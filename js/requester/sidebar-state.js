if (
  window.matchMedia("(min-width: 901px)").matches &&
  sessionStorage.getItem("pharmaflow-requester-sidebar-collapsed") === "true"
) {
  document.documentElement.classList.add("requester-sidebar-collapsed");
}
