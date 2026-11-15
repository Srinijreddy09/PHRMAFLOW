import {
  initializePage
} from "../shared/app.js";
import {
  getDatabase
} from "../shared/storage.js";

function initializeRequesterSidebar() {
  const sidebar = document.querySelector(".requester-sidebar");
  const brand = sidebar?.querySelector(".brand");
  if (!sidebar || !brand) return;

  const collapsed = window.matchMedia("(min-width: 901px)").matches &&
    sessionStorage.getItem("pharmaflow-requester-sidebar-collapsed") === "true";
  document.documentElement.classList.toggle("requester-sidebar-collapsed", collapsed);
  brand.setAttribute("role", "button");
  brand.setAttribute("tabindex", "0");

  const updateLabel = isCollapsed => {
    const label = isCollapsed ? "Expand sidebar" : "Collapse sidebar";
    brand.setAttribute("aria-label", label);
    brand.setAttribute("title", label);
    brand.setAttribute("aria-expanded", String(!isCollapsed));
  };
  const toggleSidebar = () => {
    if (!window.matchMedia("(min-width: 901px)").matches) return;
    const isCollapsed = document.documentElement.classList.toggle("requester-sidebar-collapsed");
    sessionStorage.setItem("pharmaflow-requester-sidebar-collapsed", String(isCollapsed));
    updateLabel(isCollapsed);
  };

  updateLabel(collapsed);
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

  const account = sidebar.querySelector(".account");
  const accountTrigger = account?.querySelector(".account-trigger");
  accountTrigger?.addEventListener("click", event => {
    if (window.matchMedia("(hover: hover)").matches) {
      event.stopImmediatePropagation();
    }
  }, true);
  if (account && accountTrigger) {
    account.addEventListener("mouseenter", () => {
      if (window.matchMedia("(hover: hover)").matches) {
        accountTrigger.setAttribute("aria-expanded", "true");
      }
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

  window.addEventListener("resize", () => {
    const isDesktop = window.matchMedia("(min-width: 901px)").matches;
    const isCollapsed = isDesktop &&
      sessionStorage.getItem("pharmaflow-requester-sidebar-collapsed") === "true";
    document.documentElement.classList.toggle("requester-sidebar-collapsed", isCollapsed);
    updateLabel(isCollapsed);
  });
}

export function initRequester() {
  const session = initializePage("REQUESTER");
  if (!session) return null;
  initializeRequesterSidebar();

  const database = getDatabase();
  const laboratory = database.laboratories.find(item => item.id === session.labId);

  document.querySelectorAll("[data-laboratory-name]").forEach(element => {
    element.textContent = laboratory?.name || session.name;
  });
  document.querySelectorAll("[data-user-email]").forEach(element => {
    element.textContent = session.email;
  });

  return session;
}

export function equipmentFor(database, equipmentId) {
  return database.equipment.find(equipment => equipment.id === equipmentId);
}

export function serviceFor(database, serviceId) {
  for (const equipment of database.equipment) {
    const service = equipment.services.find(item => item.id === serviceId);
    if (service) return service;
  }
  return null;
}

export function providerRating(database, providerLabId) {
  const ratings = database.ratings.filter(rating => rating.providerLabId === providerLabId);
  if (!ratings.length) return null;
  return ratings.reduce((total, rating) => total + rating.rating, 0) / ratings.length;
}

export function isApprovedActiveProvider(database, laboratory) {
  if (!laboratory || laboratory.type !== "PROVIDER") return false;
  const linkedUser = database.users.find(user => user.labId === laboratory.id);
  const approved = Boolean(laboratory.approved) ||
    laboratory.approvalState === "APPROVED" ||
    linkedUser?.status === "APPROVED";
  return approved && laboratory.verified === true && laboratory.status === "ACTIVE";
}

export function todayAsLocalDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}