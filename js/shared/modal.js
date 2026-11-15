export function openOverlay(id) {
  document.getElementById(id)?.classList.add("open");
}
export function closeOverlay(id) {
  document.getElementById(id)?.classList.remove("open");
}
export function bindOverlayClosers() {
  document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => closeOverlay(button.dataset.close));
  });
}