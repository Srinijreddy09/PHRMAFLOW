import {
  equipmentFor,
  initRequester,
  isApprovedActiveProvider,
  serviceFor,
  todayAsLocalDate
} from "./requester-common.js";
import { getDatabase, saveDatabase } from "../shared/storage.js";
import { showCustomAlert } from "../shared/dialogs.js";

const session = initRequester();
const MIN_PAGE_SIZE = 5;
const MOBILE_PAGE_SIZE = 6;
const byId = id => document.getElementById(id);
const ui = {
  loading: byId("loadingState"),
  notFound: byId("notFoundState"),
  content: byId("slotsContent"),
  close: byId("closeSlots"),
  back: byId("backToDetails"),
  slotCount: byId("slotCount"),
  slotList: byId("slotList"),
  tableWrap: document.querySelector(".slot-table-wrap"),
  pageSummary: byId("slotPageSummary"),
  selectedSlotSummary: byId("selectedSlotSummary"),
  pagination: byId("slotPagination"),
  requestBooking: byId("requestBooking")
};

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[character]));

let selectedSlotId = null;
let serviceContext = null;
let availableSlots = [];
let currentPage = 1;
let pageSize = MIN_PAGE_SIZE;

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

function findServiceContext(database, serviceId, equipmentId) {
  if (equipmentId) {
    const equipment = equipmentFor(database, equipmentId);
    const service = (equipment?.services || []).find(item => item.id === serviceId);
    return equipment && service ? { equipment, service } : null;
  }

  const service = serviceFor(database, serviceId);
  if (!service) return null;
  const equipment = (database.equipment || []).find(item =>
    (item.services || []).some(candidate => candidate.id === service.id)
  );
  return equipment ? { equipment, service } : null;
}

function providerSlots(database, context) {
  const provider = (database.laboratories || []).find(item => item.id === context.equipment.labId);
  if (!provider) return { provider: null, slots: [] };
  if (context.equipment.draft ||
      context.equipment.status !== "ACTIVE" ||
      context.service.status !== "ACTIVE" ||
      !isApprovedActiveProvider(database, provider)) {
    return { provider, slots: [] };
  }
  const slots = (database.slots || [])
    .filter(slot => slot.labId === provider.id &&
      slot.equipmentId === context.equipment.id &&
      slot.serviceId === context.service.id &&
      slot.status === "AVAILABLE" &&
      slot.date >= todayAsLocalDate())
    .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
  return { provider, slots };
}

function dateLabel(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function setNotFound() {
  ui.loading.classList.add("hidden");
  ui.content.classList.add("hidden");
  ui.notFound.classList.remove("hidden");
}

function renderPagination(totalPages) {
  const firstRangePage = currentPage <= 2 ? 1 : currentPage - 1;
  const lastRangePage = currentPage <= 2 ? Math.min(totalPages, 3) : Math.min(totalPages, currentPage + 1);
  const pageNumbers = new Set([1, totalPages]);
  for (let page = firstRangePage; page <= lastRangePage; page++) pageNumbers.add(page);
  const pages = [...pageNumbers].sort((a, b) => a - b);
  const pageItems = [];
  pages.forEach((page, index) => {
    if (index > 0 && page - pages[index - 1] > 1) {
      pageItems.push('<span class="slot-page-ellipsis" aria-hidden="true">…</span>');
    }
    pageItems.push(`
      <button class="slot-page-button" type="button" data-page="${page}"
        aria-label="Page ${page}" ${page === currentPage ? 'aria-current="page"' : ""}>
        ${page}
      </button>
    `);
  });

  ui.pagination.innerHTML = `
    <button class="slot-page-button slot-page-arrow" type="button" data-page="${currentPage - 1}"
      aria-label="Previous page" ${currentPage === 1 ? "disabled" : ""}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg>
    </button>
    ${pageItems.join("")}
    <button class="slot-page-button slot-page-arrow" type="button" data-page="${currentPage + 1}"
      aria-label="Next page" ${currentPage === totalPages ? "disabled" : ""}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg>
    </button>
  `;
}

function updatePageSize() {
  if (!window.matchMedia("(min-width: 901px)").matches) {
    pageSize = MOBILE_PAGE_SIZE;
  } else {
    const availableHeight = ui.tableWrap.clientHeight - 50;
    pageSize = Math.max(MIN_PAGE_SIZE, Math.floor(availableHeight / 50));
  }
  currentPage = Math.min(
    currentPage,
    Math.max(1, Math.ceil(availableSlots.length / pageSize))
  );
}

function renderCurrentPage() {
  updatePageSize();
  const totalPages = Math.max(1, Math.ceil(availableSlots.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const visibleSlots = availableSlots.slice(startIndex, startIndex + pageSize);
  const firstSlotNumber = availableSlots.length ? startIndex + 1 : 0;
  const lastSlotNumber = Math.min(startIndex + pageSize, availableSlots.length);

  ui.pageSummary.textContent = availableSlots.length
    ? `Showing ${firstSlotNumber}–${lastSlotNumber} of ${availableSlots.length} slots`
    : "No available slots to show";
  ui.slotList.innerHTML = visibleSlots.length
    ? visibleSlots.map(slot => {
      const selected = slot.id === selectedSlotId;
      return `
        <tr class="slot-choice">
          <td>
            <label class="slot-radio-label">
              <input type="radio" name="selectedSlot" value="${escapeHtml(slot.id)}"
                aria-label="Select ${escapeHtml(dateLabel(slot.date))}, ${escapeHtml(slot.start)} to ${escapeHtml(slot.end)}"
                ${selected ? "checked" : ""}>
            </label>
          </td>
          <td><strong class="slot-choice-date">${escapeHtml(dateLabel(slot.date))}</strong></td>
          <td><span class="slot-choice-time">${escapeHtml(slot.start)}</span></td>
          <td><span class="slot-choice-time">${escapeHtml(slot.end)}</span></td>
          <td><span class="slot-choice-status">Available</span></td>
        </tr>
      `;
    }).join("")
    : '<tr class="slot-empty-row"><td colspan="5"><div class="slot-empty">No future slots are currently available for this service.</div></td></tr>';
  ui.slotList.querySelectorAll(".slot-choice").forEach(row => {
    row.classList.toggle("selected", row.querySelector('input[name="selectedSlot"]')?.value === selectedSlotId);
  });
  ui.tableWrap.classList.toggle("has-results", visibleSlots.length > 0);
  ui.requestBooking.disabled = !selectedSlotId;
  renderPagination(totalPages);
}

function renderSlotList(slots) {
  availableSlots = slots;
  currentPage = 1;
  selectedSlotId = null;
  ui.slotCount.textContent = `${slots.length} slot${slots.length === 1 ? "" : "s"}`;
  ui.selectedSlotSummary.textContent = "";
  ui.selectedSlotSummary.classList.add("hidden");
  renderCurrentPage();
}

function renderPage() {
  const query = new URLSearchParams(location.search);
  const serviceId = query.get("id");
  if (!serviceId) {
    setNotFound();
    return;
  }

  const database = getDatabase();
  if (!database) {
    throw new Error("Requester database is unavailable.");
  }
  serviceContext = findServiceContext(database, serviceId, query.get("equipmentId"));
  if (!serviceContext) {
    setNotFound();
    return;
  }

  const { equipment, service } = serviceContext;
  const { provider, slots } = providerSlots(database, serviceContext);
  if (!provider) {
    setNotFound();
    return;
  }
  const detailUrl = `service-details.html?id=${encodeURIComponent(service.id)}&equipmentId=${encodeURIComponent(equipment.id)}`;
  ui.close.href = detailUrl;
  ui.back.href = detailUrl;

  ui.loading.classList.add("hidden");
  ui.notFound.classList.add("hidden");
  ui.content.classList.remove("hidden");
  renderSlotList(slots);
}

ui.slotList.addEventListener("change", event => {
  const input = event.target.closest('input[name="selectedSlot"]');
  if (!input) return;
  selectedSlotId = input.value;
  ui.requestBooking.disabled = false;
  const selectedSlot = availableSlots.find(slot => slot.id === selectedSlotId);
  ui.selectedSlotSummary.textContent = selectedSlot
    ? `Selected: ${dateLabel(selectedSlot.date)} · ${selectedSlot.start}–${selectedSlot.end}`
    : "";
  ui.selectedSlotSummary.classList.toggle("hidden", !selectedSlot);
  ui.slotList.querySelectorAll(".slot-choice").forEach(choice => {
    choice.classList.toggle("selected", choice.contains(input));
  });
});

ui.pagination.addEventListener("click", event => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  const page = Number(button.dataset.page);
  const totalPages = Math.max(1, Math.ceil(availableSlots.length / pageSize));
  if (!Number.isInteger(page) || page < 1 || page > totalPages || page === currentPage) return;
  currentPage = page;
  renderCurrentPage();
  ui.tableWrap.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start"
  });
});

ui.requestBooking.addEventListener("click", async () => {
  if (!selectedSlotId || !serviceContext) {
    await showCustomAlert({
      title: "Select a Slot",
      message: "Select an available slot before requesting a booking.",
      type: "warning"
    });
    return;
  }

  const database = getDatabase();
  if (!database) {
    throw new Error("Requester database is unavailable.");
  }
  const currentContext = findServiceContext(database, serviceContext.service.id, serviceContext.equipment.id);
  const { provider, slots } = currentContext
    ? providerSlots(database, currentContext)
    : { provider: null, slots: [] };
  const slot = slots.find(item => item.id === selectedSlotId);
  const isAvailable = currentContext &&
    currentContext.equipment.status === "ACTIVE" &&
    !currentContext.equipment.draft &&
    currentContext.service.status === "ACTIVE" &&
    isApprovedActiveProvider(database, provider) &&
    slot;
  if (!isAvailable) {
    await showCustomAlert({
      title: "Slot No Longer Available",
      message: "This slot is no longer available. Choose another available slot.",
      type: "warning"
    });
    window.location.reload();
    return;
  }

  const bookingId = `BR-${Date.now()}`;
  slot.status = "HELD";
  slot.bookingId = bookingId;
  database.bookings = database.bookings || [];
  database.bookings.unshift({
    id: bookingId,
    requesterLabId: session.labId,
    providerLabId: provider.id,
    equipmentId: currentContext.equipment.id,
    serviceId: currentContext.service.id,
    slotId: slot.id,
    price: currentContext.service.price,
    status: "PENDING_PROVIDER_APPROVAL",
    sample: null,
    history: [{ status: "PENDING_PROVIDER_APPROVAL", actor: "Requester", at: new Date().toISOString() }],
    report: null,
    rating: null,
    updatedAt: new Date().toISOString()
  });
  saveDatabase(database);
  location.href = `my-testing-requests.html?booking=${encodeURIComponent(bookingId)}`;
});

if (session) {
  updateSidebarBrand();
  window.addEventListener("resize", updateSidebarBrand);
  window.addEventListener("resize", renderCurrentPage);
  renderPage();
}
