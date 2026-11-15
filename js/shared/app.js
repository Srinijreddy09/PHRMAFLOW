import {
  seedDatabase
} from "../data/mock-data.js";
import {
  getSession,
  clearSession,
  getDatabase
} from "./storage.js";
export function initializePage(requiredRole) {
  seedDatabase();
  const session = getSession();
  if (!session || session.role !== requiredRole || session.status !== "APPROVED") {
    location.href = "../public/login.html";
    return null;
  }
  if (requiredRole !== "ADMIN") {
    const database = getDatabase();
    const user = database?.users.find(item => item.id === session.id);
    const laboratory = user?.labId && database?.laboratories.find(item => item.id === user.labId);
    if (user?.status === "INACTIVE" || laboratory?.status === "INACTIVE") {
      sessionStorage.setItem("deactivatedAccountUserId", user.id);
      clearSession();
      location.href = "../public/account-deactivated.html";
      return null;
    }
  }
  document.querySelectorAll("[data-user-name]").forEach(element => {
    element.textContent = session.name;
  });
  const sidebar = document.querySelector(".admin-sidebar");
  const brand = sidebar?.querySelector(".brand");
  if (brand) {
    const collapsed = document.body.classList.contains("admin-laboratory-details-page") ||
      window.matchMedia("(min-width: 901px)").matches &&
      sessionStorage.getItem("pharmaflow-admin-sidebar-collapsed") === "true";
    document.documentElement.classList.toggle("admin-sidebar-collapsed", collapsed);
    brand.setAttribute("role", "button");
    brand.setAttribute("tabindex", "0");
    const initialLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
    brand.setAttribute("aria-label", initialLabel);
    brand.setAttribute("title", initialLabel);
    brand.setAttribute("aria-expanded", String(!collapsed));
    const toggleSidebar = () => {
      if (!window.matchMedia("(min-width: 901px)").matches) return;
      const isCollapsed = document.documentElement.classList.toggle("admin-sidebar-collapsed");
      sessionStorage.setItem("pharmaflow-admin-sidebar-collapsed", String(isCollapsed));
      const label = isCollapsed ? "Expand sidebar" : "Collapse sidebar";
      brand.setAttribute("aria-label", label);
      brand.setAttribute("title", label);
      brand.setAttribute("aria-expanded", String(!isCollapsed));
    };
    brand.addEventListener("click", toggleSidebar);
    brand.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleSidebar();
      }
    });
    sidebar.querySelectorAll(".nav a").forEach(link => {
      const label = Array.from(link.childNodes)
        .filter(node => node.nodeType === Node.TEXT_NODE)
        .map(node => node.textContent)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (label) {
        link.setAttribute("aria-label", label);
        link.setAttribute("title", label);
      }
    });
  }
  const account = document.querySelector(".account");
  const accountTrigger = account?.querySelector(".account-trigger");
  accountTrigger?.addEventListener("click", () => {
    if (requiredRole === "ADMIN" && window.matchMedia("(hover: hover)").matches) return;
    const open = !account?.classList.contains("open");
    account?.classList.toggle("open", open);
    accountTrigger.setAttribute("aria-expanded", String(open));
    if (!open) accountTrigger.blur();
  });
  if (requiredRole === "ADMIN" && account && accountTrigger) {
    account.addEventListener("mouseenter", () => {
      if (!window.matchMedia("(hover: hover)").matches) return;
      accountTrigger.setAttribute("aria-expanded", "true");
    });
    account.addEventListener("mouseleave", () => {
      if (!window.matchMedia("(hover: hover)").matches) return;
      if (!account.contains(document.activeElement)) {
        account.classList.remove("open");
        accountTrigger.setAttribute("aria-expanded", "false");
      }
    });
    account.addEventListener("focusin", () => {
      accountTrigger.setAttribute("aria-expanded", "true");
    });
    account.addEventListener("focusout", event => {
      const pointerStillOverAccount = window.matchMedia("(hover: hover)").matches &&
        account.matches(":hover");
      if (!account.contains(event.relatedTarget) && !pointerStillOverAccount) {
        account.classList.remove("open");
        accountTrigger.setAttribute("aria-expanded", "false");
      }
    });
  }
  document.querySelector("[data-logout]")?.addEventListener("click", () => {
    clearSession();
    location.href = "../public/login.html";
  });
  return session;
}
export function formatMoney(value) {
  return `₹${Number(value).toLocaleString("en-IN")}`;
}
export function findService(database, serviceId) {
  for (const equipment of database.equipment) {
    const service = equipment.services.find(item => item.id === serviceId);
    if (service) return service;
  }
  return null;
}
export function badge(status) {
  const type = status.includes("COMPLETED") || status === "APPROVED" ? "success" : status.includes(
    "PENDING") || status.includes("HELD") ? "warning" : status.includes("REJECT") || status.includes(
    "CANCEL") ? "danger" : status.includes("TESTING") ? "progress" : "info";
  return `<span class="badge ${type}">${status.replaceAll("_", " ")}</span>`;
}