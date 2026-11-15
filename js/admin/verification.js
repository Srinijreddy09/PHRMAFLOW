import { initializePage, badge } from "../shared/app.js";
import { DATABASE_KEY, getDatabase } from "../shared/storage.js";

initializePage("ADMIN");

let filteredData = [];
let currentPage = 1;
let pageSize = 8;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character]));

function normalizedStatus(value) {
  const status = String(value || "PENDING").trim().toUpperCase().replaceAll(" ", "_");
  return ({ PENDING_VERIFICATION: "PENDING", VERIFIED: "APPROVED", DECLINED: "REJECTED" })[status] || status;
}

function todayDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function updateDateConstraints() {
  fromDate.max = todayDate();
  toDate.min = fromDate.value;
  if (fromDate.value && toDate.value && toDate.value < fromDate.value) toDate.value = fromDate.value;
}

function dateMatches(item) {
  const date = String(item.submitted || "").slice(0, 10);
  const from = fromDate.value;
  const to = toDate.value;
  if ((from || to) && !date) return false;
  if (from && !to) return date === from;
  return (!from || date >= from) && (!to || date <= to);
}

function filterRecords(showMessage = false) {
  filterMessage.innerHTML = "";
  if (fromDate.value > todayDate()) {
    filterMessage.innerHTML = '<div class="notice error">From date cannot be in the future.</div>';
    return;
  }
  if (fromDate.value && toDate.value && toDate.value < fromDate.value) {
    filterMessage.innerHTML = '<div class="notice error">To date cannot be earlier than From date.</div>';
    return;
  }

  const database = getDatabase();
  const query = search.value.trim().toLowerCase();
  filteredData = (database.registrations || [])
    .filter(item => (!query || [item.userId, item.contact, item.labName, item.email, item.licence]
      .some(value => String(value || "").toLowerCase().includes(query)))
      && (statusFilter.value === "ALL" || normalizedStatus(item.status) === statusFilter.value)
      && (roleFilter.value === "ALL" || item.type === roleFilter.value)
      && dateMatches(item))
    .sort((a, b) => String(b.decisionAt || b.submitted || "").localeCompare(String(a.decisionAt || a.submitted || "")));

  if (showMessage) filterMessage.innerHTML = `<div class="notice">${filteredData.length} registration(s) match the selected filters.</div>`;
  currentPage = 1;
  renderRows();
}

function safeDate(item) {
  return item.submitted ? new Date(item.submitted).toLocaleDateString("en-IN") : "-";
}

function updatePageSize() {
  const table = document.querySelector(".verification-table-wrap");
  const header = table.querySelector("thead");
  const availableHeight = table.clientHeight - header.getBoundingClientRect().height;
  pageSize = Math.max(1, Math.floor(availableHeight / 50));
  currentPage = Math.min(currentPage, Math.max(1, Math.ceil(filteredData.length / pageSize)));
}

function renderPagination() {
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const firstRangePage = currentPage <= 2 ? 1 : currentPage - 1;
  const lastRangePage = currentPage <= 2 ? Math.min(totalPages, 3) : Math.min(totalPages, currentPage + 1);
  const pageNumbers = new Set([1, totalPages]);
  for (let page = firstRangePage; page <= lastRangePage; page++) pageNumbers.add(page);
  const sortedPages = [...pageNumbers].sort((a, b) => a - b);
  let items = `<button class="verification-page-button" type="button" data-page="${currentPage - 1}" aria-label="Previous page"${currentPage === 1 ? " disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  let previous = 0;
  for (const page of sortedPages) {
    if (page - previous > 1) items += '<span class="verification-page-ellipsis" aria-hidden="true">…</span>';
    items += `<button class="verification-page-button" type="button" data-page="${page}" aria-label="Page ${page}"${page === currentPage ? ' aria-current="page"' : ""}>${page}</button>`;
    previous = page;
  }
  items += `<button class="verification-page-button" type="button" data-page="${currentPage + 1}" aria-label="Next page"${currentPage === totalPages ? " disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  pagination.innerHTML = items;
}

function renderRows() {
  updatePageSize();
  const start = (currentPage - 1) * pageSize;
  const pageRecords = filteredData.slice(start, start + pageSize);
  document.querySelector(".verification-table-wrap").classList.toggle("has-results", pageRecords.length > 0);
  rows.innerHTML = pageRecords.length
    ? pageRecords.map(item => `<tr><td>${escapeHtml(item.userId || "-")}</td><td>${escapeHtml(item.labName || "-")}</td><td>${item.type === "PROVIDER" ? "Service Provider" : "Requester"}</td><td>${safeDate(item)}</td><td>${badge(normalizedStatus(item.status))}</td><td><button class="btn btn-small" type="button" data-id="${escapeHtml(item.id)}">Review</button></td></tr>`).join("")
    : '<tr class="verification-empty-row"><td colspan="6">No verification requests match the selected filters.</td></tr>';
  rows.querySelectorAll("[data-id]").forEach(button => button.addEventListener("click", () => {
    location.href = `laboratory-details.html?registrationId=${encodeURIComponent(button.dataset.id)}&returnTo=verification`;
  }));
  renderPagination();
}

function updateNavCount() {
  const count = (getDatabase().registrations || []).filter(item => normalizedStatus(item.status) === "PENDING").length;
  document.querySelectorAll('[data-nav-count="verification"]').forEach(element => {
    element.textContent = count || "";
  });
}

search.addEventListener("input", () => filterRecords());
statusFilter.addEventListener("change", () => filterRecords());
roleFilter.addEventListener("change", () => filterRecords());
fromDate.addEventListener("change", () => { updateDateConstraints(); filterRecords(); });
toDate.addEventListener("change", () => filterRecords());
clearFilters.addEventListener("click", () => {
  search.value = "";
  statusFilter.value = "ALL";
  roleFilter.value = "ALL";
  fromDate.value = "";
  toDate.value = "";
  updateDateConstraints();
  filterRecords();
});
pagination.addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (!button || button.disabled) return;
  currentPage = Number(button.dataset.page);
  renderRows();
});
window.addEventListener("resize", () => { updatePageSize(); renderRows(); });
window.addEventListener("storage", event => {
  if (event.key !== DATABASE_KEY || !event.newValue) return;
  filterRecords();
  updateNavCount();
});

statusFilter.value = "ALL";
updateDateConstraints();
filterRecords();
updateNavCount();
