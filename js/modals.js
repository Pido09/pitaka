// Custom dark-mode-safe, password-capable modal dialogs replacing native confirm()/prompt()
// Uses <dialog id="d-modal"> placed at the root of <body> (outside .wrap) so it stays interactive over #lock.

let queue = Promise.resolve();

function openModal(opts) {
  const d = document.getElementById("d-modal");
  if (!d) {
    // Graceful fallback if DOM lacks #d-modal
    return Promise.resolve(opts.mode === "prompt" ? null : false);
  }
  const titleEl = document.getElementById("md-title");
  const msgEl = document.getElementById("md-msg");
  const fieldEl = document.getElementById("md-field");
  const labelEl = document.getElementById("md-label");
  const inputEl = document.getElementById("md-input");
  const toggleEl = document.getElementById("md-toggle");
  const errEl = document.getElementById("md-err");
  const okBtn = document.getElementById("md-ok");
  const cancelBtn = document.getElementById("md-cancel");
  const xBtn = document.getElementById("md-x");
  const form = document.getElementById("md-form");

  return new Promise(resolve => {
    let settled = false;
    const finish = val => {
      if (settled) return;
      settled = true;
      form.removeEventListener("submit", onSubmit);
      cancelBtn.removeEventListener("click", onCancel);
      xBtn?.removeEventListener("click", onCancel);
      d.removeEventListener("cancel", onDialogCancel);
      d.removeEventListener("click", onBackdrop);
      d.removeEventListener("close", onClose);
      toggleEl.removeEventListener("click", onToggle);
      if (d.open) d.close();
      resolve(val);
    };
    const onSubmit = e => {
      e.preventDefault();
      if (opts.mode === "prompt") {
        finish(inputEl.value);
      } else {
        finish(true);
      }
    };
    const onCancel = () => finish(opts.mode === "prompt" ? null : false);
    const onDialogCancel = e => { e.preventDefault(); onCancel(); };
    const onBackdrop = e => { if (e.target === d) onCancel(); };
    const onClose = () => { if (!settled && !d.open) onCancel(); };
    const onToggle = () => {
      const show = inputEl.type === "password";
      inputEl.type = show ? "text" : "password";
      toggleEl.textContent = show ? "Hide" : "Show";
      toggleEl.setAttribute("aria-pressed", String(show));
      toggleEl.setAttribute("aria-label", show ? "Hide input" : "Show input");
    };

    titleEl.textContent = opts.title || (opts.mode === "prompt" ? "Enter value" : "Confirm");
    msgEl.textContent = opts.message || "";
    msgEl.hidden = !opts.message;
    errEl.textContent = "";

    const isPrompt = opts.mode === "prompt";
    fieldEl.hidden = !isPrompt;
    if (isPrompt) {
      labelEl.textContent = opts.label || "Value";
      labelEl.hidden = !opts.label;
      inputEl.value = opts.value ?? "";
      inputEl.placeholder = opts.placeholder || "";
      inputEl.type = opts.password ? "password" : "text";
      inputEl.setAttribute("inputmode", opts.inputMode || "text");
      if (opts.maxLength) inputEl.setAttribute("maxlength", String(opts.maxLength));
      else inputEl.removeAttribute("maxlength");
      toggleEl.hidden = !opts.password;
      toggleEl.textContent = "Show";
      toggleEl.setAttribute("aria-pressed", "false");
    }

    okBtn.textContent = opts.okText || (isPrompt ? "Save" : "Confirm");
    okBtn.classList.toggle("danger", !!opts.danger);
    okBtn.classList.toggle("primary", !opts.danger);
    cancelBtn.textContent = opts.cancelText || "Cancel";

    form.addEventListener("submit", onSubmit);
    cancelBtn.addEventListener("click", onCancel);
    xBtn?.addEventListener("click", onCancel);
    d.addEventListener("cancel", onDialogCancel);
    d.addEventListener("click", onBackdrop);
    d.addEventListener("close", onClose);
    toggleEl.addEventListener("click", onToggle);

    if (!d.open || d.classList.contains("closing")) d.showModal();
    setTimeout(() => {
      if (isPrompt) {
        inputEl.focus({ preventScroll: true });
        if (!opts.password && inputEl.value) inputEl.select();
      } else {
        (opts.danger ? cancelBtn : okBtn).focus({ preventScroll: true });
      }
    }, 30);
  });
}

export function uiConfirm({ title = "Confirm", message = "", okText = "Confirm", cancelText = "Cancel", danger = false } = {}) {
  const run = () => openModal({ mode: "confirm", title, message, okText, cancelText, danger });
  const next = queue.then(run, run);
  queue = next.then(() => {}, () => {});
  return next;
}

export function uiPrompt({
  title = "Enter value",
  message = "",
  label = "",
  value = "",
  placeholder = "",
  okText = "Save",
  cancelText = "Cancel",
  password = false,
  inputMode = "text",
  maxLength = null
} = {}) {
  const run = () =>
    openModal({ mode: "prompt", title, message, label, value, placeholder, okText, cancelText, password, inputMode, maxLength });
  const next = queue.then(run, run);
  queue = next.then(() => {}, () => {});
  return next;
}
