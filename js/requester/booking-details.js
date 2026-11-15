import { initRequester, serviceFor } from "./requester-common.js";
import { getDatabase, saveDatabase } from "../shared/storage.js";
import { openOverlay, closeOverlay, bindOverlayClosers } from "../shared/modal.js";
import { getReport, reportUrl } from "../shared/report-storage.js";
import { formatMoney } from "../shared/app.js";
import { showCustomAlert, showCustomPrompt } from "../shared/dialogs.js";

const session = initRequester();
const ORDER = [
  "PENDING_PROVIDER_APPROVAL",
  "BOOKING_CONFIRMED",
  "SAMPLE_DISPATCHED",
  "SAMPLE_RECEIVED",
  "TESTING_IN_PROGRESS",
  "TESTING_COMPLETED",
  "SERVICE_COMPLETED"
];
const LABELS = [
  "Pending Provider Approval",
  "Booking Confirmed",
  "Sample Dispatched",
  "Sample Received",
  "Testing In Progress",
  "Testing Completed",
  "Report Available"
];
const byId = id => document.getElementById(id);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[character]));

const ui = {
  loading: byId("loadingState"),
  notFound: byId("notFoundState"),
  content: byId("bookingDetailsContent"),
  bookingCode: byId("bookingCode"),
  bookingStatus: byId("bookingStatus"),
  serviceName: byId("serviceName"),
  providerName: byId("providerName"),
  bookedSlot: byId("bookedSlot"),
  bookedPrice: byId("bookedPrice"),
  progress: byId("requestProgress"),
  state: byId("requestStateCard"),
  actions: byId("bookingActions"),
  sampleContext: byId("sampleContext"),
  sampleForm: byId("sampleForm"),
  ratingForm: byId("ratingForm"),
  starInput: byId("starInput"),
  ratingHelp: byId("ratingHelp")
};

let currentBookingId = new URLSearchParams(location.search).get("id") ||
  new URLSearchParams(location.search).get("booking");
let selectedRating = 0;

function findBooking(database) {
  return (database?.bookings || []).find(booking =>
    booking.id === currentBookingId && booking.requesterLabId === session?.labId
  );
}

function renderProgress(status) {
  let activeIndex = ORDER.indexOf(status);
  if (status === "AWAITING_SAMPLE_DISPATCH") activeIndex = 1;
  return `<div class="progress-track">${LABELS.map((label, index) => {
    const className = index < activeIndex ? "done" : index === activeIndex ? "active" : "";
    return `<div class="progress-stage ${className}"><span class="progress-dot"></span>${label}</div>`;
  }).join("")}</div>`;
}

function renderState(booking, provider, service, database) {
  if (booking.status === "PENDING_PROVIDER_APPROVAL") {
    return "<h3>Waiting for Provider Decision</h3><p>Your selected slot is held while the Provider reviews this request.</p>";
  }
  if (booking.status === "BOOKING_CONFIRMED") {
    return '<h3>Sample Details Required</h3><p>Submit the sample information before sending the physical sample.</p><button class="btn btn-primary" id="openSample" type="button">Submit Sample Details</button>';
  }
  if (booking.status === "AWAITING_SAMPLE_DISPATCH") {
    return `<h3>Sample Ready for Dispatch</h3><p>Attach Booking ID <strong>${escapeHtml(booking.id)}</strong> and send the sample to ${escapeHtml(provider?.address || "the Provider Laboratory")}.</p><button class="btn btn-primary" id="markSent" type="button">Mark Sample as Sent</button>`;
  }
  if (booking.status === "SAMPLE_DISPATCHED") {
    return "<h3>Sample Sent</h3><p>The Provider will mark the sample as received after checking the Booking ID and sample information.</p>";
  }
  if (booking.status === "SAMPLE_RECEIVED") {
    return "<h3>Sample Received</h3><p>The Provider has received the sample and will start testing.</p>";
  }
  if (booking.status === "TESTING_IN_PROGRESS") {
    return "<h3>Testing in Progress</h3><p>The Provider has received the sample and started testing.</p>";
  }
  if (booking.status === "TESTING_COMPLETED") {
    return "<h3>Testing Completed</h3><p>The Provider is preparing the final report.</p>";
  }
  if (booking.status === "SERVICE_COMPLETED") {
    const hasRating = booking.rating || (database.ratings || []).some(rating => rating.bookingId === booking.id);
    return `<h3>Completed Service</h3><div class="completed-report"><div><strong>${escapeHtml(booking.report?.fileName || "Test Report")}</strong><p>The report remains available in this completed booking.</p></div><div class="report-actions"><button class="btn btn-primary" id="downloadReport" type="button">Download Report</button>${hasRating ? "" : '<button class="btn" id="rateService" type="button">Rate Service</button>'}</div></div>`;
  }
  if (booking.status === "BOOKING_REJECTED") {
    return `<h3>Booking Rejected</h3><div class="notice error">${escapeHtml(booking.reason || "The Provider rejected this request.")}</div>`;
  }
  if (booking.status === "CANCELLED_BY_REQUESTER" || booking.status === "CANCELLED_BY_PROVIDER") {
    return `<h3>Booking Cancelled</h3><p>${escapeHtml(booking.reason || "This booking has been cancelled.")}</p>`;
  }
  return `<h3>${escapeHtml(String(booking.status || "Status unavailable").replaceAll("_", " "))}</h3>`;
}

function showNotFound() {
  ui.loading.hidden = true;
  ui.content.hidden = true;
  ui.notFound.hidden = false;
}

function render() {
  const database = getDatabase();
  const booking = findBooking(database);
  if (!booking) {
    showNotFound();
    return;
  }

  const provider = (database.laboratories || []).find(laboratory => laboratory.id === booking.providerLabId);
  const service = serviceFor(database, booking.serviceId);
  const slot = (database.slots || []).find(item => item.id === booking.slotId);
  const statusLabel = String(booking.status || "Status unavailable").replaceAll("_", " ");

  ui.loading.hidden = true;
  ui.notFound.hidden = true;
  ui.content.hidden = false;
  ui.bookingCode.textContent = booking.id;
  ui.bookingStatus.textContent = statusLabel;
  ui.serviceName.textContent = service?.name || "Testing service";
  ui.providerName.textContent = provider?.name || "Provider Laboratory";
  ui.bookedSlot.textContent = slot ? `${slot.date || "Date pending"} · ${slot.start || ""}${slot.end ? `–${slot.end}` : ""}` : "Slot details unavailable";
  ui.bookedPrice.textContent = formatMoney(booking.price);
  ui.progress.innerHTML = renderProgress(booking.status);
  ui.state.innerHTML = renderState(booking, provider, service, database);
  ui.actions.innerHTML = "";

  if (["PENDING_PROVIDER_APPROVAL", "BOOKING_CONFIRMED"].includes(booking.status)) {
    ui.actions.innerHTML = '<button class="btn btn-danger" id="cancelBooking" type="button">Cancel Booking</button>';
  }

  byId("openSample")?.addEventListener("click", () => {
    const minimum = service?.minimum ?? "—";
    const unit = service?.unit || "";
    ui.sampleContext.textContent = `Minimum ${minimum} ${unit}${provider?.name ? ` · ${provider.name}` : ""}`;
    openOverlay("sampleOverlay");
  });
  byId("markSent")?.addEventListener("click", () => updateStatus("SAMPLE_DISPATCHED"));
  byId("downloadReport")?.addEventListener("click", downloadReport);
  byId("rateService")?.addEventListener("click", async () => beginRating(booking, database));
  byId("cancelBooking")?.addEventListener("click", () => cancelBooking(booking));
}

function ensureHistory(booking) {
  booking.history = Array.isArray(booking.history) ? booking.history : [];
  return booking.history;
}

function updateStatus(status) {
  const database = getDatabase();
  const booking = findBooking(database);
  if (!booking || booking.status !== "AWAITING_SAMPLE_DISPATCH") return;
  booking.status = status;
  booking.updatedAt = new Date().toISOString();
  ensureHistory(booking).push({ status, actor: "Requester", at: booking.updatedAt });
  saveDatabase(database);
  render();
}

async function cancelBooking(booking) {
  const reason = await showCustomPrompt({
    title: "Cancel Booking",
    message: "Enter cancellation reason:",
    placeholder: "Reason for cancellation",
    confirmText: "Cancel Booking",
    cancelText: "Keep Booking",
    required: true,
    danger: true
  });
  if (!reason?.trim()) return;

  const database = getDatabase();
  const target = findBooking(database);
  if (!target || !["PENDING_PROVIDER_APPROVAL", "BOOKING_CONFIRMED"].includes(target.status)) return;
  target.status = "CANCELLED_BY_REQUESTER";
  target.reason = reason.trim();
  target.updatedAt = new Date().toISOString();
  ensureHistory(target).push({ status: target.status, actor: "Requester", at: target.updatedAt });

  const slot = (database.slots || []).find(item => item.id === target.slotId);
  if (slot) {
    slot.status = "AVAILABLE";
    slot.bookingId = null;
  }

  saveDatabase(database);
  render();
}

ui.sampleForm.addEventListener("submit", async event => {
  event.preventDefault();
  const formData = new FormData(ui.sampleForm);
  const database = getDatabase();
  const booking = findBooking(database);
  const service = booking && serviceFor(database, booking.serviceId);
  if (!booking || !service || booking.status !== "BOOKING_CONFIRMED") return;

  if (!formData.get("name") || !formData.get("type") || !formData.get("quantity") || !formData.get("unit")) {
    await showCustomAlert({
      title: "Sample Details Required",
      message: "Complete all required sample fields.",
      type: "warning"
    });
    return;
  }
  if (Number(formData.get("quantity")) < Number(service.minimum)) {
    await showCustomAlert({
      title: "Sample Quantity Too Low",
      message: `Minimum required quantity is ${service.minimum} ${service.unit}.`,
      type: "warning"
    });
    return;
  }

  booking.sample = Object.fromEntries(formData);
  booking.status = "AWAITING_SAMPLE_DISPATCH";
  booking.updatedAt = new Date().toISOString();
  ensureHistory(booking).push({ status: booking.status, actor: "Requester", at: booking.updatedAt });
  saveDatabase(database);
  closeOverlay("sampleOverlay");
  render();
});

async function downloadReport() {
  try {
    const report = await getReport(currentBookingId);
    if (!report) {
      await showCustomAlert({
        title: "Report Unavailable",
        message: "Report file unavailable in this browser.",
        type: "warning"
      });
      return;
    }
    const url = reportUrl(report);
    if (!url) {
      await showCustomAlert({
        title: "Report Unavailable",
        message: "Report file unavailable in this browser.",
        type: "warning"
      });
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = report.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    console.error("Unable to load the report for this booking.", error);
    await showCustomAlert({
      title: "Unable to Load Report",
      message: "Unable to load the report. Please try again.",
      type: "error"
    });
  }
}

async function beginRating(booking, database) {
  if (booking.rating || (database.ratings || []).some(rating => rating.bookingId === booking.id)) {
    await showCustomAlert({
      title: "Feedback Already Submitted",
      message: "Feedback has already been submitted for this booking.",
      type: "warning"
    });
    return;
  }
  selectedRating = 0;
  ui.ratingForm.reset();
  paintStars();
  ui.ratingHelp.textContent = "Select 1 to 5 stars.";
  openOverlay("ratingOverlay");
}

function paintStars() {
  ui.starInput.querySelectorAll("[data-rating]").forEach(button => {
    const rating = Number(button.dataset.rating);
    button.classList.toggle("selected", rating <= selectedRating);
    button.setAttribute("aria-checked", String(rating === selectedRating));
  });
}

ui.starInput.querySelectorAll("[data-rating]").forEach(button => {
  button.addEventListener("click", () => {
    selectedRating = Number(button.dataset.rating);
    ui.ratingForm.elements.rating.value = selectedRating;
    ui.ratingHelp.textContent = `${selectedRating} star${selectedRating === 1 ? "" : "s"} selected`;
    paintStars();
  });
  button.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const delta = ["ArrowRight", "ArrowUp"].includes(event.key) ? 1 : -1;
    selectedRating = Math.min(5, Math.max(1, (selectedRating || 1) + delta));
    ui.ratingForm.elements.rating.value = selectedRating;
    paintStars();
    ui.starInput.querySelector(`[data-rating="${selectedRating}"]`)?.focus();
  });
});

ui.ratingForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!selectedRating) {
    ui.ratingHelp.textContent = "Select a rating from 1 to 5 stars.";
    ui.starInput.querySelector('[data-rating="1"]')?.focus();
    return;
  }

  const database = getDatabase();
  const booking = findBooking(database);
  if (!booking || booking.status !== "SERVICE_COMPLETED" || booking.rating ||
      (database.ratings || []).some(rating => rating.bookingId === booking.id)) {
    await showCustomAlert({
      title: "Feedback Unavailable",
      message: "Feedback is not available or has already been submitted for this booking.",
      type: "warning"
    });
    closeOverlay("ratingOverlay");
    return;
  }

  const createdAt = new Date().toISOString();
  const comment = String(new FormData(ui.ratingForm).get("comment") || "").trim();
  booking.rating = selectedRating;
  booking.updatedAt = createdAt;
  database.ratings = Array.isArray(database.ratings) ? database.ratings : [];
  database.ratings.push({
    bookingId: booking.id,
    providerLabId: booking.providerLabId,
    requesterLabId: booking.requesterLabId,
    serviceId: booking.serviceId,
    rating: selectedRating,
    comment,
    createdAt
  });
  saveDatabase(database);
  closeOverlay("ratingOverlay");
  render();
});

bindOverlayClosers();
if (session && currentBookingId) render();
else showNotFound();
