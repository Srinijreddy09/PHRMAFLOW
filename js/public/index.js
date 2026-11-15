import { getSession } from "../shared/storage.js";

const dashboardByRole = {
  ADMIN: "pages/admin/dashboard.html",
  REQUESTER: "pages/requester/dashboard.html",
  PROVIDER: "pages/provider/dashboard.html"
};
const session = getSession();
const dashboard = session?.status === "APPROVED" ? dashboardByRole[session.role] : null;

if (dashboard) {
  location.replace(dashboard);
}
