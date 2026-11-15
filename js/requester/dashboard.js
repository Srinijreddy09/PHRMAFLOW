import { initRequester } from "./requester-common.js";
import { BOOKING_STATUS } from "../shared/constants.js";
import { DATABASE_KEY, getDatabase } from "../shared/storage.js";

const session = initRequester();
const rejectedStatuses = new Set([
  BOOKING_STATUS.REJECTED,
  "CANCELLED_BY_REQUESTER",
  "CANCELLED_BY_PROVIDER"
]);
const testingStatuses = new Set([
  BOOKING_STATUS.DISPATCHED,
  BOOKING_STATUS.RECEIVED,
  BOOKING_STATUS.TESTING,
  BOOKING_STATUS.TESTED
]);

const metricDefinitions = [
  {
    label: "Pending Provider Approval",
    hint: "Awaiting Provider decision",
    status: BOOKING_STATUS.PENDING,
    icon: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7v5l3 2"></path>'
  },
  {
    label: "Confirmed Bookings",
    hint: "Ready for sample details",
    status: BOOKING_STATUS.CONFIRMED,
    icon: '<path d="M7 3v3m10-3v3M4.5 9h15M6 5h12a2 2 0 0 1 2 2v12H4V7a2 2 0 0 1 2-2Z"></path><path d="m9 14 2 2 4-4"></path>'
  },
  {
    label: "Samples to Dispatch",
    hint: "Sample details submitted",
    status: BOOKING_STATUS.AWAITING_DISPATCH,
    icon: '<path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z"></path><circle cx="7" cy="18" r="1.8"></circle><circle cx="18" cy="18" r="1.8"></circle><path d="M6 10h5"></path>'
  },
  {
    label: "Testing In Progress",
    hint: "Provider is performing the test",
    status: BOOKING_STATUS.TESTING,
    icon: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M8 15h8"></path>'
  },
  {
    label: "Reports Available",
    hint: "Ready to download",
    reportCount: true,
    icon: '<path d="M7 3.5h7l4 4V21H6V4.5a1 1 0 0 1 1-1Z"></path><path d="M14 3.5V8h4M9 13h6m-6 4h6"></path>'
  },
  {
    label: "Completed Services",
    hint: "Reports delivered",
    status: BOOKING_STATUS.COMPLETED,
    icon: '<circle cx="12" cy="12" r="8.5"></circle><path d="m8.5 12.2 2.2 2.2 4.8-5"></path>'
  }
];

function isReportReadyOrCompleted(booking) {
  return booking.status === BOOKING_STATUS.COMPLETED || Boolean(booking.report);
}

function countStatus(bookings, status) {
  return bookings.filter(booking => booking.status === status).length;
}

function renderMetrics(bookings) {
  const metrics = document.getElementById("metrics");
  metrics.innerHTML = metricDefinitions.map(metric => {
    const value = metric.reportCount
      ? bookings.filter(booking => booking.report).length
      : countStatus(bookings, metric.status);
    return `
      <article class="requester-metric">
        <div class="requester-metric-heading">
          <span>${metric.label}</span>
          <span class="requester-metric-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${metric.icon}</svg>
          </span>
        </div>
        <strong>${value}</strong>
        <small>${metric.hint}</small>
      </article>
    `;
  }).join("");
}

function percentage(value, total) {
  return total ? Math.round(value / total * 100) : 0;
}

function renderLegend(targetId, rows, total) {
  const target = document.getElementById(targetId);
  target.innerHTML = rows.map(row => `
    <li>
      <span class="requester-legend-swatch requester-legend-swatch--${row.color}" aria-hidden="true"></span>
      <span class="requester-legend-label">${row.label}</span>
      <strong>${percentage(row.value, total)}%</strong>
      <b>${row.value}</b>
    </li>
  `).join("");
}

function renderPieChart(targetId, legendId, rows, title, unit) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const radius = 92;
  const center = 120;
  let startAngle = -90;
  const segments = rows.map((row, index) => {
    const span = total ? row.value / total * 360 : 0;
    if (!span) return "";

    const detail = `${row.value} of ${total} ${unit} (${percentage(row.value, total)}%)`;
    let shape;
    if (span >= 359.999) {
      shape = `<circle class="pie-segment-shape" cx="${center}" cy="${center}" r="${radius}" fill="var(--chart-${row.color})"></circle>`;
    } else {
      const gap = Math.min(1.4, span / 4);
      const firstAngle = startAngle + gap;
      const lastAngle = startAngle + span - gap;
      const firstRadians = firstAngle * Math.PI / 180;
      const lastRadians = lastAngle * Math.PI / 180;
      const firstX = center + radius * Math.cos(firstRadians);
      const firstY = center + radius * Math.sin(firstRadians);
      const lastX = center + radius * Math.cos(lastRadians);
      const lastY = center + radius * Math.sin(lastRadians);
      const largeArc = lastAngle - firstAngle > 180 ? 1 : 0;
      shape = `<path class="pie-segment-shape" fill="var(--chart-${row.color})" stroke="#fff" stroke-width="2" d="M ${center} ${center} L ${firstX} ${firstY} A ${radius} ${radius} 0 ${largeArc} 1 ${lastX} ${lastY} Z"></path>`;
    }

    const segment = `
      <g class="pie-segment requester-chart-point" tabindex="0" role="img"
        aria-label="${row.label}: ${detail}" aria-describedby="${targetId}Tooltip"
        data-chart-point data-point-label="${row.label}" data-point-detail="${detail}" data-point-color="${row.color}"
        style="animation-delay:${index * 100}ms">
        ${shape}
      </g>
    `;
    startAngle += span;
    return segment;
  });
  const target = document.getElementById(targetId);
  const description = rows.map(row => `${row.label}: ${row.value}`).join(". ");

  target.innerHTML = `
    <svg class="requester-pie-chart" viewBox="0 0 240 240" role="img" aria-labelledby="${targetId}-title ${targetId}-description">
      <title id="${targetId}-title">${title}</title>
      <desc id="${targetId}-description">${description || `No ${unit} recorded.`}</desc>
      ${total
        ? `<g>${segments.join("")}</g>`
        : `<circle cx="${center}" cy="${center}" r="${radius}" fill="var(--chart-track)"></circle>`}
    </svg>
  `;
  renderLegend(legendId, rows, total);
  bindChartTooltips(targetId);
}

function renderLifecycleChart(total, inProgress, completed) {
  const target = document.getElementById("lifecycleChart");
  const rows = [
    { label: "In Progress / Dispatched", value: inProgress, color: "requester" },
    { label: "Reports Ready / Completed", value: completed, color: "approved" }
  ];
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  let start = 0;
  const segments = rows.map((row, index) => {
    const length = total ? row.value / total * circumference : 0;
    if (!length) return "";
    const detail = `${row.value} of ${total} active or submitted requests (${percentage(row.value, total)}%)`;
    const segment = `
      <circle class="requester-donut-segment requester-chart-point" cx="110" cy="110" r="${radius}" fill="none"
        stroke="var(--chart-${row.color})" stroke-width="24" tabindex="0" role="img"
        aria-label="${row.label}: ${detail}" aria-describedby="lifecycleChartTooltip"
        data-chart-point data-point-label="${row.label}" data-point-detail="${detail}" data-point-color="${row.color}"
        stroke-dasharray="${Math.max(0, length - 4)} ${circumference}"
        stroke-dashoffset="${-start}" style="animation-delay:${index * 100}ms"></circle>
    `;
    start += length;
    return segment;
  });

  target.innerHTML = `
    <svg class="requester-donut-chart" viewBox="0 0 220 220" role="img" aria-labelledby="lifecycleChart-title lifecycleChart-description">
      <title id="lifecycleChart-title">Testing and sample lifecycle</title>
      <desc id="lifecycleChart-description">In Progress or Dispatched: ${inProgress}. Reports Ready or Completed: ${completed}.</desc>
      <g transform="rotate(-90 110 110)">
        <circle cx="110" cy="110" r="${radius}" fill="none" stroke="var(--chart-track)" stroke-width="24"></circle>
        ${segments.join("")}
      </g>
      <text class="requester-donut-total" x="110" y="106" text-anchor="middle">${total}</text>
      <text class="requester-donut-unit" x="110" y="130" text-anchor="middle">TOTAL REQUESTS</text>
    </svg>
  `;
  document.getElementById("lifecycleStats").innerHTML = rows.map(row => `
    <div class="requester-lifecycle-stat">
      <span class="requester-legend-swatch requester-legend-swatch--${row.color}" aria-hidden="true"></span>
      <span>${row.label}</span>
      <strong>${row.value}</strong>
    </div>
  `).join("");
  bindChartTooltips("lifecycleChart");
}

function bindChartTooltips(chartId) {
  const chart = document.getElementById(chartId);
  const card = chart.closest(".requester-chart");
  const tooltip = document.getElementById(`${chartId}Tooltip`);
  const label = tooltip.querySelector(".requester-chart-tooltip-copy strong");
  const detail = tooltip.querySelector(".requester-chart-tooltip-copy small");
  const swatch = tooltip.querySelector(".requester-chart-tooltip-swatch");
  let activePoint = null;

  function positionTooltip(point, event) {
    const cardBounds = card.getBoundingClientRect();
    const pointBounds = point.getBoundingClientRect();
    const fromPointer = event?.type.startsWith("pointer");
    const anchorX = fromPointer ? event.clientX : pointBounds.left + pointBounds.width / 2;
    const anchorY = fromPointer ? event.clientY : pointBounds.top + pointBounds.height / 2;
    const gap = 12;
    let left = anchorX - cardBounds.left + gap;
    let top = anchorY - cardBounds.top + gap;

    if (left + tooltip.offsetWidth > cardBounds.width - 8) {
      left = anchorX - cardBounds.left - tooltip.offsetWidth - gap;
    }
    if (top + tooltip.offsetHeight > cardBounds.height - 8) {
      top = anchorY - cardBounds.top - tooltip.offsetHeight - gap;
    }

    tooltip.style.left = `${Math.max(8, Math.min(left, cardBounds.width - tooltip.offsetWidth - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(top, cardBounds.height - tooltip.offsetHeight - 8))}px`;
  }

  function show(point, event) {
    activePoint?.classList.remove("is-highlighted");
    activePoint = point;
    point.classList.add("is-highlighted");
    label.textContent = point.dataset.pointLabel;
    detail.textContent = point.dataset.pointDetail;
    swatch.style.setProperty("--tooltip-color", `var(--chart-${point.dataset.pointColor})`);
    tooltip.classList.add("is-visible");
    tooltip.setAttribute("aria-hidden", "false");
    positionTooltip(point, event);
  }

  function hide(point) {
    point.classList.remove("is-highlighted");
    if (activePoint !== point || point.matches(":focus")) return;
    activePoint = null;
    tooltip.classList.remove("is-visible");
    tooltip.setAttribute("aria-hidden", "true");
  }

  chart.querySelectorAll("[data-chart-point]").forEach(point => {
    point.addEventListener("pointerenter", event => show(point, event));
    point.addEventListener("pointermove", event => positionTooltip(point, event));
    point.addEventListener("pointerleave", () => hide(point));
    point.addEventListener("focus", event => show(point, event));
    point.addEventListener("blur", () => hide(point));
  });
}

function renderDashboard() {
  const database = getDatabase();
  const bookings = (database?.bookings || []).filter(booking => booking.requesterLabId === session.labId);
  const activeBookings = bookings.filter(booking => !rejectedStatuses.has(booking.status));
  const completedBookings = activeBookings.filter(isReportReadyOrCompleted);
  const inProgressBookings = activeBookings.length - completedBookings.length;
  const testingBookings = activeBookings.filter(booking =>
    testingStatuses.has(booking.status) && !isReportReadyOrCompleted(booking)
  );
  const pendingDispatchBookings = activeBookings.length - testingBookings.length - completedBookings.length;
  const approvalPending = countStatus(bookings, BOOKING_STATUS.PENDING);
  const rejectedOrCancelled = bookings.filter(booking => rejectedStatuses.has(booking.status)).length;
  const confirmed = bookings.length - approvalPending - rejectedOrCancelled;

  renderMetrics(bookings);
  renderPieChart("approvalChart", "approvalLegend", [
    { label: "Pending Approval", value: approvalPending, color: "pending" },
    { label: "Confirmed", value: confirmed, color: "approved" },
    { label: "Rejected / Cancelled", value: rejectedOrCancelled, color: "rejected" }
  ], "Booking approval status", "requests");
  renderLifecycleChart(activeBookings.length, inProgressBookings, completedBookings.length);
  renderPieChart("completionChart", "completionLegend", [
    { label: "Pending Dispatch", value: pendingDispatchBookings, color: "pending" },
    { label: "Testing In Progress", value: testingBookings.length, color: "requester" },
    { label: "Completed", value: completedBookings.length, color: "approved" }
  ], "Request completion breakdown", "active requests");
}

if (session) {
  renderDashboard();
  window.addEventListener("storage", event => {
    if (event.key === DATABASE_KEY && event.newValue) renderDashboard();
  });
}
