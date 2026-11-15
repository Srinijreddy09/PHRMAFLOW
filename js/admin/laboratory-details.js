import { initializePage } from "../shared/app.js";
import { DATABASE_KEY, getDatabase, saveDatabase } from "../shared/storage.js";
import { getRegistrationDocument, createDocumentUrl } from "../shared/document-storage.js";

initializePage("ADMIN");
const params = new URLSearchParams(location.search);
const registrationId = params.get("registrationId");
const labId = params.get("labId");
const returnTo = params.get("returnTo") === "laboratories" ? "laboratory-management.html" : "verification-requests.html";
closeDetails.href = returnTo;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character]));
const normalizeStatus = value => {
  const status = String(value || "PENDING").trim().toUpperCase().replaceAll(" ", "_");
  return ({ PENDING_VERIFICATION: "PENDING", VERIFIED: "APPROVED", DECLINED: "REJECTED" })[status] || status;
};
const dateLabel = value => value ? new Date(value).toLocaleDateString("en-IN") : "-";
const detail = (label, value, full = false) => `
  <div class="detail-item ${full ? "full" : ""}">
    <strong>${escapeHtml(label)}</strong><span>${escapeHtml(value || "-")}</span>
  </div>`;
let currentDocument = null;
let currentDocumentUrl = null;
let source = null;
let sourceType = "";

function showMessage(message, type = "error") {
  detailsMessage.innerHTML = `<div class="notice ${type}">${escapeHtml(message)}</div>`;
}

function renderDocumentUnavailable(message = "The uploaded document is unavailable in this browser.") {
  documentName.textContent = source?.documentName || "Document unavailable";
  documentPreview.innerHTML = `<div class="document-unavailable"><strong>Document unavailable</strong><p>${escapeHtml(message)}</p></div>`;
  downloadDocument.disabled = true;
  openFullPreview.disabled = true;
}

async function renderDocument(record) {
  if (currentDocumentUrl) URL.revokeObjectURL(currentDocumentUrl);
  currentDocumentUrl = null;
  currentDocument = null;
  currentDocument = await getRegistrationDocument(record.documentId || record.id);
  if (!currentDocument) {
    renderDocumentUnavailable();
    return;
  }
  documentName.textContent = currentDocument.name;
  currentDocumentUrl = createDocumentUrl(currentDocument);
  downloadDocument.disabled = false;
  openFullPreview.disabled = false;
  const isPdf = currentDocument.type === "application/pdf" || currentDocument.name.toLowerCase().endsWith(".pdf");
  documentPreview.innerHTML = isPdf
    ? `<iframe class="actual-document-frame" src="${currentDocumentUrl}#page=1&view=Fit&zoom=page-fit&toolbar=0&navpanes=0&scrollbar=0" title="Licence document"></iframe>`
    : `<img class="actual-document-image" src="${currentDocumentUrl}" alt="Uploaded laboratory licence document">`;
}

function renderAccountDetails(record, user) {
  const role = record.type === "PROVIDER" ? "Service Provider" : "Requester";
  accountDetails.innerHTML = [
    detail("User ID", record.userId || user?.id),
    detail("User Type", role),
    detail("Contact Person", record.contact),
    detail("Laboratory", record.labName || record.name),
    detail("Email", record.email || user?.email),
    detail("Country Code and Mobile", `${record.countryCode || "+91"} ${record.mobile || "-"}`),
    detail("Registration Date", dateLabel(record.submitted || record.registrationDate)),
    detail("Verification Status", sourceType === "laboratory" ? "APPROVED" : normalizeStatus(record.status)),
    ...(sourceType === "registration" ? [detail("Submission Attempt", `${record.verificationAttempts || 1} of 3`)] : [
      detail("Account Status", record.status)
    ])
  ].join("");

  const streetAddress = record.streetAddress || record.address;
  const location = [
    detail("Building and Street Address", streetAddress, true),
    detail("City", record.city),
    detail("State / Province / Region", record.state),
    detail("Postal / PIN Code", record.pincode),
    detail("Country", record.country)
  ];
  locationDetails.innerHTML = location.join("");

  licenceDetails.innerHTML = [
    detail("Licence / Registration Number", record.licence),
    detail("Issuing Authority", record.authority),
    detail("Issue Date", record.issue),
    detail("Expiry Date", record.expiry || "Not specified"),
    ...(sourceType === "laboratory" ? [detail("Approval Date", dateLabel(record.approved))] : [])
  ].join("");
}

function updateActions(record) {
  const status = normalizeStatus(record.status);
  const pending = sourceType === "registration" && status === "PENDING";
  const approved = sourceType === "laboratory" && record.verified && record.approved;
  pendingActions.classList.toggle("hidden", !pending);
  crossCheckCard.classList.toggle("hidden", !pending);
  approvedActions.classList.toggle("hidden", !approved);
  if (approved) {
    changeStatus.textContent = record.status === "ACTIVE" ? "Deactivate Laboratory" : "Activate Laboratory";
    changeStatus.className = record.status === "ACTIVE" ? "btn btn-danger" : "btn btn-primary";
  }
}

async function loadDetails() {
  const database = getDatabase();
  if (registrationId) {
    sourceType = "registration";
    source = (database.registrations || []).find(item => item.id === registrationId);
  } else if (labId) {
    sourceType = "laboratory";
    source = (database.laboratories || []).find(item => item.id === labId);
  }
  if (!source) {
    documentPreview.innerHTML = "";
    showMessage("The selected laboratory or registration could not be found.");
    return;
  }
  const registration = sourceType === "registration"
    ? source
    : (database.registrations || []).find(item => item.labId === source.id);
  const user = (database.users || []).find(item => item.labId === source.labId || item.labId === source.id);
  const record = sourceType === "laboratory" ? { ...registration, ...source } : source;
  renderAccountDetails(record, user);
  updateActions(source);
  await renderDocument(registration || source);
}

function decideRegistration(status, remark = "") {
  const database = getDatabase();
  const registration = (database.registrations || []).find(item => item.id === registrationId);
  if (!registration) {
    showMessage("The registration could not be found. Return to the verification list and try again.");
    return;
  }
  const timestamp = new Date().toISOString();
  registration.decisionAt = timestamp;
  registration.decisionBy = "PharmaFlow Administrator";
  registration.history = Array.isArray(registration.history) ? registration.history : [];
  registration.history.push({ status, at: timestamp, by: registration.decisionBy, remark });
  if (status === "APPROVED") {
    registration.status = "APPROVED";
    registration.remark = "";
    const user = (database.users || []).find(item => item.id === registration.userId);
    if (user) user.status = "APPROVED";
    const laboratory = {
      id: registration.labId,
      name: registration.labName,
      type: registration.type,
      address: registration.address,
      streetAddress: registration.streetAddress || registration.address,
      country: registration.country,
      state: registration.state,
      city: registration.city,
      pincode: registration.pincode,
      licence: registration.licence,
      authority: registration.authority,
      issue: registration.issue,
      expiry: registration.expiry,
      status: "ACTIVE",
      verified: true,
      approvalState: "APPROVED",
      approved: timestamp,
      registrationDate: registration.submitted,
      contact: registration.contact,
      countryCode: registration.countryCode || "+91",
      mobile: registration.mobile,
      email: registration.email,
      documentName: registration.documentName,
      documentId: registration.documentId || registration.id,
      documentType: registration.documentType,
      documentSize: registration.documentSize
    };
    const laboratoryIndex = (database.laboratories || []).findIndex(item => item.id === registration.labId);
    if (laboratoryIndex >= 0) database.laboratories[laboratoryIndex] = { ...database.laboratories[laboratoryIndex], ...laboratory };
    else database.laboratories.push(laboratory);
    database.registrationAttempts = (database.registrationAttempts || []).filter(item => item.email !== registration.email);
  } else {
    registration.status = "REJECTED";
    registration.remark = String(remark).slice(0, 500);
    registration.verificationAttempts = Math.min(3, Math.max(1, Number(registration.verificationAttempts) || 1));
    registration.maxVerificationAttempts = 3;
    registration.canResubmit = registration.verificationAttempts < 3;
    database.users = (database.users || []).filter(item => item.id !== registration.userId && item.labId !== registration.labId);
    database.laboratories = (database.laboratories || []).filter(item => item.id !== registration.labId);
  }
  saveDatabase(database);
  location.href = "verification-requests.html";
}

approveRegistration.addEventListener("click", () => {
  const checks = [...document.querySelectorAll("[data-crosscheck]")];
  if (checks.some(check => !check.checked)) {
    showMessage("Complete all document cross-checks before approval.");
    return;
  }
  approveDialog.showModal();
});
approveDialog.addEventListener("close", () => {
  if (approveDialog.returnValue === "approve") decideRegistration("APPROVED");
});
rejectRegistration.addEventListener("click", () => {
  rejectionCard.classList.remove("hidden");
  rejectRemark.focus();
});
cancelReject.addEventListener("click", () => {
  rejectionCard.classList.add("hidden");
  rejectRemark.value = "";
  rejectError.textContent = "";
});
rejectRemark.addEventListener("input", () => {
  remarkCount.textContent = rejectRemark.value.length;
  rejectError.textContent = "";
});
rejectForm.addEventListener("submit", event => {
  event.preventDefault();
  const reason = rejectRemark.value.trim();
  if (reason.length < 15) {
    rejectError.textContent = "Enter a clear rejection reason of at least 15 characters.";
    return;
  }
  decideRegistration("REJECTED", reason);
});

changeStatus.addEventListener("click", () => {
  statusReasonTitle.textContent = source.status === "ACTIVE" ? "Deactivate Laboratory" : "Activate Laboratory";
  confirmStatus.textContent = source.status === "ACTIVE" ? "Confirm Deactivation" : "Confirm Activation";
  confirmStatus.className = source.status === "ACTIVE" ? "btn btn-danger" : "btn btn-primary";
  statusReasonCard.classList.remove("hidden");
  statusReason.focus();
});
cancelStatus.addEventListener("click", () => {
  statusReasonCard.classList.add("hidden");
  statusReason.value = "";
  statusError.textContent = "";
});
statusForm.addEventListener("submit", event => {
  event.preventDefault();
  const reason = statusReason.value.trim();
  if (reason.length < 10) {
    statusError.textContent = "Enter a clear reason of at least 10 characters.";
    return;
  }
  const database = getDatabase();
  const laboratory = (database.laboratories || []).find(item => item.id === labId);
  if (!laboratory) {
    showMessage("The laboratory could not be found. Return to Laboratory Management and try again.");
    return;
  }
  laboratory.status = laboratory.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  laboratory.lastStatusReason = reason;
  laboratory.lastStatusChange = new Date().toISOString();
  const user = (database.users || []).find(item => item.labId === laboratory.id);
  if (user) user.status = laboratory.status === "ACTIVE" ? "APPROVED" : "INACTIVE";
  saveDatabase(database);
  statusReasonCard.classList.add("hidden");
  statusReason.value = "";
  loadDetails();
  showMessage("Laboratory account status updated.", "success");
});

downloadDocument.addEventListener("click", () => {
  if (!currentDocument || !currentDocumentUrl) return;
  const link = document.createElement("a");
  link.href = currentDocumentUrl;
  link.download = currentDocument.name;
  link.click();
});
openFullPreview.addEventListener("click", () => {
  if (currentDocumentUrl) window.open(currentDocumentUrl, "_blank", "noopener");
});
window.addEventListener("storage", event => {
  if (event.key === DATABASE_KEY && event.newValue) loadDetails();
});

loadDetails();
