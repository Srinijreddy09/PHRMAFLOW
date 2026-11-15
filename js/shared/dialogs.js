const DIALOG_STYLES_URL = new URL("../../css/shared/dialogs.css", import.meta.url).href;
let dialogStylesReady;
let dialogQueue = Promise.resolve();
let toastRegion;

function ensureDialogStyles() {
  if (!dialogStylesReady) {
    dialogStylesReady = new Promise((resolve, reject) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = DIALOG_STYLES_URL;
      link.dataset.pharmaflowDialogs = "true";
      link.onload = resolve;
      link.onerror = () => reject(new Error(`Unable to load dialog styles from ${DIALOG_STYLES_URL}`));
      document.head.append(link);
    });
  }
  return dialogStylesReady;
}

function enqueueDialog(options) {
  const result = dialogQueue.then(() => presentDialog(options));
  dialogQueue = result.then(() => undefined, () => undefined);
  return result;
}

function presentDialog({
  mode,
  title,
  message,
  type,
  confirmText,
  cancelText,
  danger,
  placeholder,
  required
}) {
  return ensureDialogStyles().then(() => new Promise(resolve => {
    const previousFocus = document.activeElement;
    const overlay = document.createElement("div");
    const dialogId = `appMessage${crypto.randomUUID?.() || Date.now()}`;
    const iconByType = { success: "✓", confirm: "?", question: "?", prompt: "?", info: "?", warning: "!" };
    const iconText = iconByType[type] || "!";

    overlay.className = "app-message-overlay";
    overlay.innerHTML = `
      <section class="app-message-dialog" role="dialog" aria-modal="true"
        aria-labelledby="${dialogId}Title" aria-describedby="${dialogId}Message">
        <div class="app-message-icon ${type}" aria-hidden="true">${iconText}</div>
        <h2 id="${dialogId}Title"></h2>
        <p id="${dialogId}Message"></p>
        ${mode === "prompt" ? `<input class="form-control app-message-input" type="text"
          placeholder="${escapeAttribute(placeholder)}" ${required ? "required" : ""}>` : ""}
        <p class="app-message-error" aria-live="polite"></p>
        <div class="app-message-actions">
          ${mode === "alert" ? "" : `<button class="btn app-message-cancel" type="button"></button>`}
          <button class="btn btn-primary app-message-confirm${danger ? " danger" : ""}" type="button"></button>
        </div>
      </section>
    `;

    const titleNode = overlay.querySelector("h2");
    const messageNode = overlay.querySelector(`#${dialogId}Message`);
    const input = overlay.querySelector(".app-message-input");
    const errorNode = overlay.querySelector(".app-message-error");
    const confirmButton = overlay.querySelector(".app-message-confirm");
    const cancelButton = overlay.querySelector(".app-message-cancel");
    titleNode.textContent = title;
    messageNode.textContent = message;
    confirmButton.textContent = confirmText;
    if (cancelButton) cancelButton.textContent = cancelText;

    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      overlay.classList.remove("is-open");
      overlay.addEventListener("transitionend", () => overlay.remove(), { once: true });
      setTimeout(() => overlay.remove(), 220);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
      resolve(value);
    };
    const acceptDialog = () => {
      if (mode === "prompt") {
        const value = input.value.trim();
        if (required && !value) {
          errorNode.textContent = "This field is required.";
          input.focus();
          return;
        }
        finish(value);
      } else {
        finish(mode === "confirm");
      }
    };

    overlay.addEventListener("click", event => {
      if (event.target === overlay) finish(mode === "alert" ? undefined : mode === "confirm" ? false : null);
    });
    overlay.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(mode === "alert" ? undefined : mode === "confirm" ? false : null);
      } else if (event.key === "Enter" && mode === "prompt") {
        event.preventDefault();
        acceptDialog();
      } else if (event.key === "Tab") {
        const focusable = [...overlay.querySelectorAll("button:not(:disabled), input:not(:disabled)")];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    input?.addEventListener("input", () => { errorNode.textContent = ""; });
    confirmButton.addEventListener("click", acceptDialog);
    cancelButton?.addEventListener("click", () => {
      finish(mode === "confirm" ? false : null);
    });

    document.body.append(overlay);
    requestAnimationFrame(() => {
      overlay.classList.add("is-open");
      (input || confirmButton).focus();
    });
  }));
}

function escapeAttribute(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

export function showCustomAlert({ title = "Notice", message = "", type = "error", confirmText = "OK" } = {}) {
  return enqueueDialog({ mode: "alert", title, message, type, confirmText }).then(() => undefined);
}

export function showCustomConfirm({
  title = "Please Confirm",
  message = "",
  confirmText = "Continue",
  cancelText = "Cancel",
  danger = false
} = {}) {
  return enqueueDialog({ mode: "confirm", title, message, type: "confirm", confirmText, cancelText, danger });
}

export function showCustomPrompt({
  title = "Enter a Value",
  message = "",
  placeholder = "",
  confirmText = "Continue",
  cancelText = "Cancel",
  required = false,
  danger = false
} = {}) {
  return enqueueDialog({
    mode: "prompt",
    title,
    message,
    type: "prompt",
    confirmText,
    cancelText,
    placeholder,
    required,
    danger
  });
}

export async function showCustomToast({ title = "", message = "", type = "info", duration = 4200 } = {}) {
  await ensureDialogStyles();
  if (!toastRegion) {
    toastRegion = document.createElement("div");
    toastRegion.className = "app-toast-region";
    toastRegion.setAttribute("aria-live", "polite");
    toastRegion.setAttribute("aria-relevant", "additions");
    document.body.append(toastRegion);
  }

  const iconByType = { success: "✓", info: "?", warning: "!", error: "!" };
  const toast = document.createElement("section");
  toast.className = `app-toast ${type}`;
  toast.innerHTML = `
    <span class="app-toast-icon" aria-hidden="true">${iconByType[type] || "?"}</span>
    <div class="app-toast-copy">
      ${title ? "<strong></strong>" : ""}
      <p></p>
    </div>
    <button class="app-toast-close" type="button" aria-label="Dismiss notification">×</button>
  `;
  if (title) toast.querySelector("strong").textContent = title;
  toast.querySelector("p").textContent = message;
  const dismiss = () => {
    toast.classList.remove("is-visible");
    setTimeout(() => toast.remove(), 180);
  };
  toast.querySelector(".app-toast-close").addEventListener("click", dismiss);
  toastRegion.append(toast);
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  if (duration > 0) setTimeout(dismiss, duration);
  return toast;
}
