import { initProvider, serviceFor, stars, toast } from "./provider-common.js";
import { getDatabase } from "../shared/storage.js";
import { openOverlay, bindOverlayClosers } from "../shared/modal.js";

const session = initProvider();
bindOverlayClosers();

const applied = { q: "", service: "ALL", rating: "ALL" };

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const formatDate = value => new Date(value).toLocaleDateString("en-IN");
const tone = rating => rating >= 4 ? "success" : rating === 3 ? "warning" : "danger";

// Filled stars are highlighted, empty stars are muted.
const starMarkup = value => `<span class="star-row" aria-label="${value} out of 5 stars"><span class="star-on">${"★".repeat(value)}</span><span class="star-off">${"☆".repeat(5 - value)}</span></span>`;

function labName(db, id) {
  return db.laboratories.find(l => l.id === id)?.name || "-";
}

function setupServices() {
  const db = getDatabase();
  const ids = [...new Set(db.ratings.filter(r => r.providerLabId === session.labId).map(r => r.serviceId))];
  serviceFilter.innerHTML = '<option value="ALL">All Services</option>' + ids.map(id => `<option value="${id}">${escapeHtml(serviceFor(db, id)?.name || id)}</option>`).join("");
}

// The summary depends only on all ratings (not on the filters), so it is drawn once.
function renderSummary(all) {
  const average = all.length ? all.reduce((sum, r) => sum + r.rating, 0) / all.length : null;
  averageRating.textContent = average ? average.toFixed(1) : "No ratings yet";
  averageStars.innerHTML = average ? starMarkup(Math.round(average)) : "";
  reviewCount.textContent = all.length ? `Based on ${all.length} completed service review${all.length === 1 ? "" : "s"}` : "";
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  all.forEach(r => { counts[r.rating] = (counts[r.rating] || 0) + 1; });
  ratingDistribution.innerHTML = [5, 4, 3, 2, 1].map(value => {
    const count = counts[value] || 0, percent = all.length ? count / all.length * 100 : 0;
    return `<div class="distribution-row"><span>${value} <i class="star-on" aria-hidden="true">★</i></span><div class="distribution-bar"><div class="distribution-fill tone-${tone(value)}" style="width:${percent}%"></div></div><strong>${count}</strong></div>`;
  }).join("");
}

function render() {
  const db = getDatabase();
  const q = applied.q;
  const labs = new Map(db.laboratories.map(l => [l.id, l.name || "-"]));
  const services = new Map();
  const service = id => { if (!services.has(id)) services.set(id, serviceFor(db, id)?.name || "-"); return services.get(id); };

  const data = db.ratings.filter(r => r.providerLabId === session.labId && (
    (applied.service === "ALL" || r.serviceId === applied.service) &&
    (applied.rating === "ALL" || String(r.rating) === applied.rating) &&
    (!q || r.bookingId.toLowerCase().includes(q) || (labs.get(r.requesterLabId) || "").toLowerCase().includes(q))
  ));

  feedbackCount.textContent = `${data.length} review${data.length === 1 ? "" : "s"}`;
  rows.innerHTML = data.length ? data.map(r => `<tr><td><strong>${escapeHtml(r.bookingId)}</strong><br><small>${formatDate(r.createdAt)}</small></td><td>${escapeHtml(labs.get(r.requesterLabId) || "-")}</td><td>${escapeHtml(service(r.serviceId))}</td><td><span class="rating-cell">${starMarkup(r.rating)}<span class="rating-pill ${tone(r.rating)}">${r.rating}/5</span></span></td><td><span class="feedback-comment${r.comment ? "" : " is-empty"}">${r.comment ? escapeHtml(r.comment) : "No comment"}</span></td><td><button class="btn btn-small" data-id="${escapeHtml(r.bookingId)}">View Details</button></td></tr>`).join("") : '<tr><td colspan="6"><div class="empty">No completed-service feedback matches the filters.</div></td></tr>';
  rows.querySelectorAll("[data-id]").forEach(b => b.onclick = () => show(b.dataset.id));
}

function show(id) {
  const db = getDatabase(), r = db.ratings.find(x => x.bookingId === id);
  feedbackTitle.textContent = `Feedback for ${r.bookingId}`;
  feedbackDetail.innerHTML = `<div class="testing-summary"><div class="detail-grid"><div class="detail-item"><strong>Booking ID</strong>${escapeHtml(r.bookingId)}</div><div class="detail-item"><strong>Requester Laboratory</strong>${escapeHtml(labName(db, r.requesterLabId))}</div><div class="detail-item"><strong>Testing Service</strong>${escapeHtml(serviceFor(db, r.serviceId)?.name || "-")}</div><div class="detail-item"><strong>Submitted Date</strong>${formatDate(r.createdAt)}</div></div></div><div class="feedback-rating-card ${tone(r.rating)}"><span>Rating Received</span><div class="feedback-stars">${starMarkup(r.rating)}</div><small>${r.rating}/5</small></div><div class="sample-card"><h3>Requester Feedback</h3><p class="feedback-text">${r.comment ? escapeHtml(r.comment) : "No written feedback was submitted."}</p></div><div class="status-note">Ratings and feedback are read-only and cannot be changed by the Service Provider.</div>`;
  openOverlay("feedbackOverlay");
}

function applyCurrent() {
  applied.q = search.value.trim().toLowerCase();
  applied.service = serviceFilter.value;
  applied.rating = ratingFilter.value;
  render();
}

applyFilters.onclick = () => {
  applyCurrent();
  if (rows.querySelector(".empty")) toast.info("No feedback matches the selected filters.");
};
search.addEventListener("keydown", e => { if (e.key === "Enter") applyFilters.click(); });
clearFilters.onclick = () => {
  search.value = "";
  serviceFilter.value = "ALL";
  ratingFilter.value = "ALL";
  applyCurrent();
  toast.info("Filters cleared.");
};

setupServices();
renderSummary(getDatabase().ratings.filter(r => r.providerLabId === session.labId));
render();
