import { DATABASE_KEY, getDatabase } from "../shared/storage.js";

const userId = sessionStorage.getItem("deactivatedAccountUserId");
function renderStatus() {
  const database = getDatabase();
  const user = (database?.users || []).find(item => item.id === userId);
  if (!user) {
    statusIcon.textContent = "!";
    statusIcon.classList.add("is-deactivated");
    statusIcon.classList.remove("is-active");
    statusTitle.textContent = "Account Status Unavailable";
    statusMessage.textContent = "We could not confirm this account's status. Return to the login page and try again.";
    deactivationReasonSection.classList.add("hidden");
    deactivationContact.classList.add("hidden");
    return;
  }

  const laboratory = (database?.laboratories || []).find(item => item.id === user.labId);
  const isDeactivated = user.status === "INACTIVE" || laboratory?.status === "INACTIVE";
  statusIcon.textContent = isDeactivated ? "!" : "✓";
  statusIcon.classList.toggle("is-deactivated", isDeactivated);
  statusIcon.classList.toggle("is-active", !isDeactivated);
  statusTitle.textContent = isDeactivated ? "Account Deactivated" : "Account Active";
  statusMessage.textContent = isDeactivated
    ? "This account has been deactivated by the Admin. Contact the Admin for help. You can log in again once the account is activated."
    : "The Admin has reactivated this account. You can now log in.";
  deactivationReasonSection.classList.toggle("hidden", !isDeactivated);
  deactivationContact.classList.toggle("hidden", !isDeactivated);
  if (isDeactivated) {
    const reason = String(laboratory?.lastStatusReason || "").trim();
    deactivationReason.textContent = reason || "No deactivation reason was recorded. Contact the Admin for help.";
  }
}

window.addEventListener("storage", event => {
  if (event.key === DATABASE_KEY) renderStatus();
});

renderStatus();
