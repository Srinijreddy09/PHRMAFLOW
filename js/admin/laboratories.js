import { initializePage } from "../shared/app.js";
import { DATABASE_KEY, getDatabase } from "../shared/storage.js";

initializePage("ADMIN");
let filteredData = [];
let currentPage = 1;
let pageSize = 8;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character]));

function statusBadge(value) {
  const status = String(value || "").trim().toUpperCase();
  const tone = status === "ACTIVE" ? "success" : status === "INACTIVE" ? "danger" : "info";
  return `<span class="badge ${tone}">${escapeHtml(status || "UNKNOWN")}</span>`;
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
  const approved = String(item.approved || item.registrationDate || "").slice(0, 10);
  const from = fromDate.value;
  const to = toDate.value;
  if ((from || to) && !approved) return false;
  if (from && !to) return approved === from;
  return (!from || approved >= from) && (!to || approved <= to);
}

function filterRecords() {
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
  filteredData = (database.laboratories || []).filter(item => item.verified && item.approved
    && (!query || [database.users.find(user => user.labId === item.id)?.id, item.name, item.email, item.licence]
      .some(value => String(value || "").toLowerCase().includes(query)))
    && (roleFilter.value === "ALL" || item.type === roleFilter.value)
    && (accountFilter.value === "ALL" || item.status === accountFilter.value)
    && dateMatches(item));
  currentPage = 1;
  renderRows();
}

function updatePageSize() {
  const table = document.querySelector(".laboratory-table-wrap");
  const header = table.querySelector("thead");
  pageSize = Math.max(1, Math.floor((table.clientHeight - header.getBoundingClientRect().height) / 50));
  currentPage = Math.min(currentPage, Math.max(1, Math.ceil(filteredData.length / pageSize)));
}

function renderPagination() {
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const firstRangePage = currentPage <= 2 ? 1 : currentPage - 1;
  const lastRangePage = currentPage <= 2 ? Math.min(totalPages, 3) : Math.min(totalPages, currentPage + 1);
  const pageNumbers = new Set([1, totalPages]);
  for (let page = firstRangePage; page <= lastRangePage; page++) pageNumbers.add(page);
  const sortedPages = [...pageNumbers].sort((a, b) => a - b);
  let items = `<button class="laboratory-page-button" type="button" data-page="${currentPage - 1}" aria-label="Previous page"${currentPage === 1 ? " disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  let previous = 0;
  for (const page of sortedPages) {
    if (page - previous > 1) items += '<span class="laboratory-page-ellipsis" aria-hidden="true">…</span>';
    items += `<button class="laboratory-page-button" type="button" data-page="${page}" aria-label="Page ${page}"${page === currentPage ? ' aria-current="page"' : ""}>${page}</button>`;
    previous = page;
  }
  items += `<button class="laboratory-page-button" type="button" data-page="${currentPage + 1}" aria-label="Next page"${currentPage === totalPages ? " disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  pagination.innerHTML = items;
}

function renderRows() {
  updatePageSize();
  const database = getDatabase();
  const start = (currentPage - 1) * pageSize;
  const pageRecords = filteredData.slice(start, start + pageSize);
  document.querySelector(".laboratory-table-wrap").classList.toggle("has-results", pageRecords.length > 0);
  rows.innerHTML = pageRecords.length
    ? pageRecords.map(item => `<tr><td>${escapeHtml(database.users.find(user => user.labId === item.id)?.id || "-")}</td><td>${escapeHtml(item.name)}</td><td>${item.type === "PROVIDER" ? "Service Provider" : "Requester"}</td><td>${new Date(item.approved || item.registrationDate).toLocaleDateString("en-IN")}</td><td>${statusBadge(item.status)}</td><td><button class="btn btn-small" type="button" data-id="${escapeHtml(item.id)}">Review</button></td></tr>`).join("")
    : '<tr class="laboratory-empty-row"><td colspan="6">No approved laboratory accounts match the selected filters.</td></tr>';
  rows.querySelectorAll("[data-id]").forEach(button => button.addEventListener("click", () => {
    location.href = `laboratory-details.html?labId=${encodeURIComponent(button.dataset.id)}&returnTo=laboratories`;
  }));
  renderPagination();
}

search.addEventListener("input", filterRecords);
roleFilter.addEventListener("change", filterRecords);
accountFilter.addEventListener("change", filterRecords);
fromDate.addEventListener("change", () => { updateDateConstraints(); filterRecords(); });
toDate.addEventListener("change", filterRecords);
clearFilters.addEventListener("click", () => {
  search.value = "";
  roleFilter.value = "ALL";
  accountFilter.value = "ALL";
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
window.addEventListener("resize", renderRows);
window.addEventListener("storage", event => {
  if (event.key === DATABASE_KEY && event.newValue) filterRecords();
});

updateDateConstraints();
filterRecords();
