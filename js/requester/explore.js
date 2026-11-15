import { initRequester, isApprovedActiveProvider, providerRating, todayAsLocalDate } from "./requester-common.js";
import { getDatabase } from "../shared/storage.js";
import { formatMoney } from "../shared/app.js";
import { getEquipmentImage, imageUrl } from "../shared/equipment-image-storage.js";

initRequester();
const PAGE_SIZE = 8;
const byId = id => document.getElementById(id);
const ui = {
  keyword: byId("keyword"),
  locationFilter: byId("locationFilter"),
  maxPrice: byId("maxPrice"),
  ratingFilter: byId("ratingFilter"),
  dateFilter: byId("dateFilter"),
  clearFilters: byId("clearFilters"),
  sort: byId("sort"),
  resultsCount: byId("resultsCount"),
  activeFilters: byId("activeFilters"),
  results: byId("results"),
  pagination: byId("pagination")
};

function updateSidebarBrand() {
  const brand = document.querySelector(".requester-sidebar .brand");
  if (!brand) return;
  if (window.matchMedia("(min-width: 901px)").matches) {
    brand.setAttribute("role", "button");
    brand.setAttribute("tabindex", "0");
    return;
  }
  brand.removeAttribute("role");
  brand.removeAttribute("tabindex");
  brand.removeAttribute("aria-expanded");
  brand.setAttribute("aria-label", "PharmaFlow");
}

let currentPage = 1;
let renderToken = 0;
let filterTimeout;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[character]));

function eligibleProviderServices() {
  const database = getDatabase();
  const today = todayAsLocalDate();
  const ratings = database.ratings || [];
  const services = [];

  for (const equipment of database.equipment || []) {
    if (equipment.draft || equipment.status !== "ACTIVE") continue;
    const provider = (database.laboratories || []).find(item => item.id === equipment.labId);
    if (!isApprovedActiveProvider(database, provider)) continue;

    for (const service of equipment.services || []) {
      if (service.status !== "ACTIVE" || Number(service.price) <= 0) continue;
      const slots = (database.slots || [])
        .filter(slot => slot.labId === provider.id &&
          slot.equipmentId === equipment.id &&
          slot.serviceId === service.id &&
          slot.status === "AVAILABLE" &&
          slot.date >= today)
        .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
      if (!slots.length) continue;

      services.push({
        provider,
        equipment,
        service,
        slots,
        rating: providerRating(database, provider.id),
        reviewCount: ratings.filter(rating => rating.providerLabId === provider.id).length
      });
    }
  }
  return services;
}

function activeFilterLabels(term) {
  return [
    term && `Search: ${ui.keyword.value.trim()}`,
    ui.locationFilter.value && `Location: ${ui.locationFilter.value.trim()}`,
    ui.maxPrice.value && `Maximum: ${formatMoney(ui.maxPrice.value)}`,
    ui.ratingFilter.value !== "0" && `${ui.ratingFilter.value}+ stars`,
    ui.dateFilter.value && `Slot: ${ui.dateFilter.value}`
  ].filter(Boolean);
}

function sortResults(items) {
  items.sort((a, b) => {
    switch (ui.sort.value) {
      case "price-desc":
        return b.service.price - a.service.price;
      case "rating":
        return (b.rating || 0) - (a.rating || 0);
      case "date":
        return `${a.slots[0].date} ${a.slots[0].start}`.localeCompare(`${b.slots[0].date} ${b.slots[0].start}`);
      case "location":
        return String(a.provider.address || "").localeCompare(String(b.provider.address || ""));
      default:
        return a.service.price - b.service.price;
    }
  });
}

function providerCity(address) {
  return String(address || "")
    .split(",")
    .map(part => part.trim())
    .find(Boolean) || "Location not provided";
}

function starDisplay(rating) {
  const filled = rating ? Math.max(0, Math.min(5, Math.round(rating))) : 0;
  return "★".repeat(filled) + "☆".repeat(5 - filled);
}

function renderPagination(totalPages) {
  if (!totalPages) {
    ui.pagination.hidden = true;
    ui.pagination.innerHTML = "";
    return;
  }

  const firstRangePage = currentPage <= 2 ? 1 : currentPage - 1;
  const lastRangePage = currentPage <= 2 ? Math.min(totalPages, 3) : Math.min(totalPages, currentPage + 1);
  const pageNumbers = new Set([1, totalPages]);
  for (let page = firstRangePage; page <= lastRangePage; page++) pageNumbers.add(page);
  const sortedPages = [...pageNumbers].sort((a, b) => a - b);
  let items = `<button class="explore-page-button" type="button" data-page="${currentPage - 1}" aria-label="Previous page"${currentPage === 1 ? " disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  let previous = 0;

  for (const page of sortedPages) {
    if (page - previous > 1) {
      items += '<span class="explore-page-ellipsis" aria-hidden="true">…</span>';
    }
    items += `<button class="explore-page-button" type="button" data-page="${page}" aria-label="Page ${page}"${page === currentPage ? ' aria-current="page"' : ""}>${page}</button>`;
    previous = page;
  }

  items += `<button class="explore-page-button" type="button" data-page="${currentPage + 1}" aria-label="Next page"${currentPage === totalPages ? " disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>`;
  ui.pagination.innerHTML = items;
  ui.pagination.hidden = false;
}

function renderServiceCard(result) {
  const { provider, equipment, service, slots, rating, reviewCount } = result;
  const equipmentImage = result.imageUrl
    ? `<img src="${escapeHtml(result.imageUrl)}" alt="${escapeHtml(equipment.name)}">`
    : '<div class="service-image-placeholder"><span aria-hidden="true">PF</span><small>Equipment image not available</small></div>';
  const ratingText = rating ? rating.toFixed(1) : "New";
  const ratingLabel = rating ? `${rating.toFixed(1)} out of 5 stars` : "No ratings yet";
  const ratingCount = `${reviewCount} review${reviewCount === 1 ? "" : "s"}`;
  const slot = slots[0];
  const detailsHref = `service-details.html?id=${encodeURIComponent(service.id)}&equipmentId=${encodeURIComponent(equipment.id)}`;

  return `
    <article class="service-result-card">
      <div class="service-image">
        ${equipmentImage}
      </div>
      <div class="service-card-body">
        <h3 class="service-title">${escapeHtml(equipment.name)}</h3>
        <p class="equipment-caption">${escapeHtml(service.name)}</p>
        <div class="service-provider">
          <div class="service-provider-name">
            <strong>${escapeHtml(provider.name)}</strong>
            <span class="verified-provider" title="Verified provider" aria-label="Verified provider">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>
            </span>
          </div>
          <p class="provider-location">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 6.5c0 3.2-5 7.5-5 7.5S3 9.7 3 6.5a5 5 0 1 1 10 0Z" stroke="currentColor" stroke-width="1.4"></path><circle cx="8" cy="6.5" r="1.6" stroke="currentColor" stroke-width="1.4"></circle></svg>
            <span>${escapeHtml(providerCity(provider.address))}</span>
          </p>
        </div>
        <div class="service-rating">
          <span class="service-rating-stars" role="img" aria-label="${ratingLabel}">${starDisplay(rating)}</span>
          <strong>${ratingText}</strong>
          <span class="service-rating-count">(${ratingCount})</span>
        </div>
        <div class="service-price-row">
          <strong class="service-price">${formatMoney(service.price)} <small>/ test</small></strong>
          <span class="service-next-slot">Next slot<br>${escapeHtml(slot.date)} · ${escapeHtml(slot.start)}</span>
        </div>
        <footer class="service-card-actions">
          <a class="btn btn-primary" href="${detailsHref}">Book Now</a>
        </footer>
      </div>
    </article>
  `;
}

async function renderResults(resetPage = true) {
  if (resetPage) currentPage = 1;
  const token = ++renderToken;
  const term = ui.keyword.value.trim().toLowerCase();
  let items = eligibleProviderServices();
  if (term) {
    items = items.filter(result =>
      [result.equipment.name, result.service.name, result.provider.name, result.provider.address]
        .some(value => String(value || "").toLowerCase().includes(term))
    );
  }
  items = items.filter(result =>
    (!ui.locationFilter.value || String(result.provider.address || "")
      .toLowerCase().includes(ui.locationFilter.value.trim().toLowerCase())) &&
    (!ui.maxPrice.value || Number(result.service.price) <= Number(ui.maxPrice.value)) &&
    (ui.ratingFilter.value === "0" || (result.rating || 0) >= Number(ui.ratingFilter.value)) &&
    (!ui.dateFilter.value || result.slots.some(slot => slot.date === ui.dateFilter.value))
  );
  sortResults(items);

  ui.resultsCount.textContent = `${items.length} available equipment service${items.length === 1 ? "" : "s"}`;
  const labels = activeFilterLabels(term);
  ui.activeFilters.innerHTML = labels.length
    ? labels.map(label => `<span class="filter-chip">${escapeHtml(label)}</span>`).join("")
    : '<span class="filter-hint">No optional filters applied.</span>';

  if (!items.length) {
    ui.results.innerHTML = '<div class="eligibility-empty"><h3>No available equipment or services found</h3><p>Try changing the search or filters. Published services also require a future available slot.</p></div>';
    renderPagination(0);
    return true;
  }

  const totalPages = Math.ceil(items.length / PAGE_SIZE);
  currentPage = Math.min(currentPage, totalPages);
  renderPagination(totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = items.slice(start, start + PAGE_SIZE);
  const cards = await Promise.all(pageItems.map(async result => {
    try {
      const image = await getEquipmentImage(result.equipment.id);
      return { ...result, imageUrl: image ? imageUrl(image) : "" };
    } catch (error) {
      console.error("Unable to load the provider equipment image.", error);
      return { ...result, imageUrl: "" };
    }
  }));
  if (token !== renderToken) return false;

  ui.results.innerHTML = cards.map(renderServiceCard).join("");
  return true;
}
ui.clearFilters.addEventListener("click", () => {
  ui.keyword.value = "";
  ui.locationFilter.value = "";
  ui.maxPrice.value = "";
  ui.ratingFilter.value = "0";
  ui.dateFilter.value = "";
  renderResults();
});
function scheduleFilterRender() {
  clearTimeout(filterTimeout);
  filterTimeout = setTimeout(() => renderResults(), 160);
}

ui.keyword.addEventListener("input", scheduleFilterRender);
ui.locationFilter.addEventListener("input", scheduleFilterRender);
ui.maxPrice.addEventListener("input", scheduleFilterRender);
ui.ratingFilter.addEventListener("change", () => renderResults());
ui.dateFilter.addEventListener("change", () => renderResults());
ui.sort.addEventListener("change", () => renderResults());
ui.pagination.addEventListener("click", async event => {
  const button = event.target.closest("[data-page]");
  if (!button || button.disabled) return;
  currentPage = Number(button.dataset.page);
  const rendered = await renderResults(false);
  if (rendered) ui.results.scrollIntoView({ behavior: "smooth", block: "start" });
});
ui.dateFilter.min = todayAsLocalDate();
updateSidebarBrand();
window.addEventListener("resize", updateSidebarBrand);
renderResults();
