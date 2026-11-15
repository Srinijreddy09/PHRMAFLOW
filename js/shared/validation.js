export const validators = {
  required: value => String(value ?? "").trim().length > 0,
  email: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  mobile: value => /^\d{10}$/.test(value),
  name: value => /^[A-Za-z ]{3,}$/.test(String(value).trim()),
  password: value => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(value),
  positive: value => Number(value) > 0,
  futureDate: value => new Date(value) >= new Date(new Date().toDateString())
};
export function setError(form, name, text) {
  const field = form.elements[name];
  if (!field) return;
  field.setAttribute("aria-invalid", "true");
  let error = field.closest(".form-group")?.querySelector(".field-error");
  if (!error) {
    error = document.createElement("div");
    error.className = "field-error";
    field.closest(".form-group")?.append(error);
  }
  error.textContent = text;
}
export function clearErrors(form) {
  form.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  form.querySelectorAll(".field-error").forEach(error => error.textContent = "");
}