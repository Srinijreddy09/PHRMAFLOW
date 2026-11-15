import { initProvider, equipmentFor, serviceFor } from "./provider-common.js";
import { getDatabase, saveDatabase } from "../shared/storage.js";
import { openOverlay, closeOverlay, bindOverlayClosers } from "../shared/modal.js";
import { formatMoney } from "../shared/app.js";

const session = initProvider();
bindOverlayClosers();

const DEFAULT_STATUS = "PENDING_PROVIDER_APPROVAL";
const APPROVED_STATUSES = new Set([
  "APPROVED",
  "BOOKING_APPROVED",
  "PROVIDER_APPROVED",
  "BOOKING_CONFIRMED",
  "CONFIRMED",
  "SAMPLE_SUBMITTED",
  "SAMPLE_DISPATCHED",
  "SAMPLE_RECEIVED",
  "TESTING_IN_PROGRESS",
  "TESTING_COMPLETED",
  "REPORT_UPLOADED",
  "COMPLETED"
]);

const REJECTED_STATUSES = new Set([
  "REJECTED",
  "BOOKING_REJECTED",
  "PROVIDER_REJECTED"
]);

function normalizedStatus(value) {
  return String(value || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
}

function bookingWasApproved(booking) {
  const currentStatus = normalizedStatus(booking.status);
  const historyStatuses = Array.isArray(booking.history)
    ? booking.history.map(entry => normalizedStatus(entry?.status))
    : [];

  return APPROVED_STATUSES.has(currentStatus) ||
    historyStatuses.some(status => APPROVED_STATUSES.has(status)) ||
    Boolean(booking.approvedAt || booking.providerApprovedAt || booking.approvedByProvider);
}

function bookingWasRejected(booking) {
  const currentStatus = normalizedStatus(booking.status);
  const historyStatuses = Array.isArray(booking.history)
    ? booking.history.map(entry => normalizedStatus(entry?.status))
    : [];

  return REJECTED_STATUSES.has(currentStatus) ||
    historyStatuses.some(status => REJECTED_STATUSES.has(status));
}

const searchInput = document.getElementById("search");
const statusFilter = document.getElementById("statusFilter");
const serviceFilter = document.getElementById("serviceFilter");
const clearFilters = document.getElementById("clearFilters");
const rows = document.getElementById("rows");
const bookingDetail = document.getElementById("bookingDetail");
const decisionActions = document.getElementById("decisionActions");
const approveButton = document.getElementById("approve");
const rejectButton = document.getElementById("reject");
const rejectForm = document.getElementById("rejectForm");
const rejectReason = document.getElementById("rejectReason");

let currentId = null;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[character]));

function belongsToSelectedStatus(booking, selectedStatus) {
  if (selectedStatus === "ALL") return true;
  if (selectedStatus === "BOOKING_CONFIRMED") return bookingWasApproved(booking);
  if (selectedStatus === "BOOKING_REJECTED") return bookingWasRejected(booking);
  return normalizedStatus(booking.status) === normalizedStatus(selectedStatus);
}

function requesterName(db, booking) {
  return db.laboratories?.find(lab => lab.id === booking.requesterLabId)?.name || "-";
}

function setupServices() {
  const db = getDatabase();
  const providerBookings = (db.bookings || []).filter(booking => booking.providerLabId === session.labId);
  const serviceIds = [...new Set(providerBookings.map(booking => booking.serviceId).filter(Boolean))];
  const selectedService = serviceFilter.value || "ALL";

  serviceFilter.innerHTML = '<option value="ALL">All Services</option>' + serviceIds
    .map(id => `<option value="${escapeHtml(id)}">${escapeHtml(serviceFor(db, id)?.name || id)}</option>`)
    .join("");

  serviceFilter.value = serviceIds.includes(selectedService) ? selectedService : "ALL";
}

function render() {
  const db = getDatabase();
  const query = searchInput.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value || DEFAULT_STATUS;
  const selectedService = serviceFilter.value || "ALL";

  const data = (db.bookings || [])
    .filter(booking => booking.providerLabId === session.labId)
    .filter(booking => belongsToSelectedStatus(booking, selectedStatus))
    .filter(booking => selectedService === "ALL" || booking.serviceId === selectedService)
    .filter(booking => {
      if (!query) return true;
      return String(booking.id || "").toLowerCase().includes(query) ||
        requesterName(db, booking).toLowerCase().includes(query);
    })
    .sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));

  rows.innerHTML = data.length ? data.map(booking => {
    const slot = (db.slots || []).find(item => item.id === booking.slotId);
    return `<tr>
      <td>${escapeHtml(booking.id)}</td>
      <td>${escapeHtml(requesterName(db, booking))}</td>
      <td>${escapeHtml(equipmentFor(db, booking.equipmentId)?.name || "-")}</td>
      <td>${escapeHtml(serviceFor(db, booking.serviceId)?.name || "-")}</td>
      <td>${slot ? `${escapeHtml(slot.date)}, ${escapeHtml(slot.start)}` : "-"}</td>
      <td>${formatMoney(Number(booking.price) || 0)}</td>
      <td><button class="btn btn-small" type="button" data-id="${escapeHtml(booking.id)}">View Details</button></td>
    </tr>`;
  }).join("") : '<tr><td colspan="7"><div class="empty">No booking requests match the selected filters.</div></td></tr>';

  rows.querySelectorAll("[data-id]").forEach(button => {
    button.addEventListener("click", () => show(button.dataset.id));
  });
}

function show(id) {
  const db = getDatabase();
  const booking = (db.bookings || []).find(item => item.id === id && item.providerLabId === session.labId);
  if (!booking) return;

  currentId = id;
  const slot = (db.slots || []).find(item => item.id === booking.slotId);
  bookingDetail.innerHTML = `<div class="booking-summary-grid">
    <div class="booking-summary-item"><label>Requester Laboratory</label><div>${escapeHtml(requesterName(db, booking))}</div></div>
    <div class="booking-summary-item"><label>Booking ID</label><div>${escapeHtml(booking.id)}</div></div>
    <div class="booking-summary-item"><label>Equipment</label><div>${escapeHtml(equipmentFor(db, booking.equipmentId)?.name || "-")}</div></div>
    <div class="booking-summary-item"><label>Service</label><div>${escapeHtml(serviceFor(db, booking.serviceId)?.name || "-")}</div></div>
    <div class="booking-summary-item"><label>Requested Slot</label><div>${slot ? `${escapeHtml(slot.date)}, ${escapeHtml(slot.start)}-${escapeHtml(slot.end)}` : "-"}</div></div>
    <div class="booking-summary-item"><label>Price</label><div>${formatMoney(Number(booking.price) || 0)}</div></div>
  </div>${booking.reason ? `<div class="notice error">${escapeHtml(booking.reason)}</div>` : ""}`;

  decisionActions.classList.toggle("hidden", booking.status !== DEFAULT_STATUS);
  openOverlay("bookingOverlay");
}

function decide(approved, reason = "") {
  const db = getDatabase();
  const booking = (db.bookings || []).find(item => item.id === currentId && item.providerLabId === session.labId);
  if (!booking || booking.status !== DEFAULT_STATUS) return;

  booking.status = approved ? "BOOKING_CONFIRMED" : "BOOKING_REJECTED";
  booking.reason = reason;
  booking.updatedAt = new Date().toISOString();
  booking.history = Array.isArray(booking.history) ? booking.history : [];
  booking.history.push({ status: booking.status, actor: "Provider", at: booking.updatedAt });

  const slot = (db.slots || []).find(item => item.id === booking.slotId);
  if (slot) {
    slot.status = approved ? "BOOKED" : "AVAILABLE";
    slot.bookingId = approved ? booking.id : null;
  }

  saveDatabase(db);
  closeOverlay("bookingOverlay");
  closeOverlay("rejectOverlay");
  setupServices();
  render();
}

approveButton.addEventListener("click", () => {
  if (confirm("Approve this booking request?")) decide(true);
});

rejectButton.addEventListener("click", () => {
  rejectReason.value = "";
  rejectForm.querySelector(".field-error").textContent = "";
  openOverlay("rejectOverlay");
});

rejectForm.addEventListener("submit", event => {
  event.preventDefault();
  const reason = rejectReason.value.trim();
  if (reason.length < 10) {
    rejectForm.querySelector(".field-error").textContent = "Enter a clear reason of at least 10 characters.";
    return;
  }
  decide(false, reason);
});

clearFilters.addEventListener("click", () => {
  searchInput.value = "";
  statusFilter.value = DEFAULT_STATUS;
  serviceFilter.value = "ALL";
  render();
});

searchInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);
serviceFilter.addEventListener("change", render);

statusFilter.value = DEFAULT_STATUS;
setupServices();
render();

const requestedBooking = new URLSearchParams(location.search).get("booking");
if (requestedBooking) setTimeout(() => show(requestedBooking), 0);
