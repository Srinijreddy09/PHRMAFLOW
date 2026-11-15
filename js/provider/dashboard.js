import { initProvider } from "./provider-common.js";
import { getDatabase } from "../shared/storage.js";

const session = initProvider();
const db = getDatabase();
const equipment = db.equipment.filter(e => e.labId === session.labId && !e.draft && e.status === "ACTIVE");
const bookings = db.bookings.filter(b => b.providerLabId === session.labId);
const count = status => bookings.filter(b => b.status === status).length;

const ICONS = {
  equipment: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" />',
  pending: '<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />',
  sample: '<path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8M12 13v8" />',
  testing: '<path d="M10 3h4M11 3v6l-4.5 8a2 2 0 0 0 1.8 3h7.4a2 2 0 0 0 1.8-3L13 9V3" /><path d="M8.5 15h7" />',
  report: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" /><path d="M14 3v5h5M9 13h6M9 17h6" />',
  done: '<circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" />'
};

// [label, value, help, icon, tone, link, needs attention when above zero]
const metrics = [
  ["Published Equipment", equipment.length, "Active equipment records", "equipment", "brand", "equipment-services.html", false],
  ["Pending Booking Requests", count("PENDING_PROVIDER_APPROVAL"), "Awaiting Provider decision", "pending", "warning", "booking-requests.html", true],
  ["Samples Awaiting Receipt", count("SAMPLE_DISPATCHED"), "Requester marked as dispatched", "sample", "info", "testing-management.html", true],
  ["Testing In Progress", count("TESTING_IN_PROGRESS"), "Active testing services", "testing", "brand", "testing-management.html", false],
  ["Reports Pending Upload", count("TESTING_COMPLETED"), "Testing completed", "report", "danger", "testing-management.html", true],
  ["Completed Services", count("SERVICE_COMPLETED"), "Reports delivered", "done", "success", "testing-management.html", false]
];

document.getElementById("metrics").innerHTML = metrics.map(([label, value, help, icon, tone, link, attention]) =>
  `<a class="provider-metric tone-${tone}${value === 0 ? " is-zero" : ""}${attention && value > 0 ? " needs-attention" : ""}" href="${link}" aria-label="${label}: ${value}. ${help}">
    <span class="metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon]}</svg></span>
    <span class="metric-label">${label}</span>
    <strong>${value}</strong>
    <small>${help}</small>
  </a>`).join("");

// Short summary of what needs the Provider's attention (uses the same counts as the cards).
const todo = [
  [count("PENDING_PROVIDER_APPROVAL"), "booking request", "to review"],
  [count("SAMPLE_DISPATCHED"), "sample", "to receive"],
  [count("TESTING_COMPLETED"), "report", "to upload"]
].filter(([n]) => n > 0);
const total = todo.reduce((sum, [n]) => sum + n, 0);
const banner = document.getElementById("dashboardBanner");
if (banner) {
  banner.classList.toggle("is-clear", total === 0);
  banner.querySelector("[data-banner-title]").textContent = total === 0 ? "You're all caught up" : `${total} item${total === 1 ? "" : "s"} need${total === 1 ? "s" : ""} your attention`;
  banner.querySelector("[data-banner-text]").textContent = total === 0
    ? "There are no pending requests, samples or reports right now."
    : todo.map(([n, noun, action]) => `${n} ${noun}${n === 1 ? "" : "s"} ${action}`).join(" \u2022 ");
}
