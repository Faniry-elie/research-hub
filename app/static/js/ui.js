import { esc, icon } from "./utils.js";

export function loadingHTML() {
  return `
    <div class="loading-wrap" role="status" aria-label="Chargement">
      <div class="cds--loading">
        <svg class="cds--loading__svg" viewBox="-75 -75 150 150">
          <circle class="cds--loading__background" cx="0" cy="0" r="37.5"></circle>
          <circle class="cds--loading__stroke" cx="0" cy="0" r="37.5"></circle>
        </svg>
      </div>
    </div>`;
}

export function setPageLoading(isLoading) {
  const bar = document.getElementById("app-progress");
  if (!bar) return;
  bar.classList.toggle("is-active", isLoading);
  bar.setAttribute("aria-hidden", String(!isLoading));
}

export function setButtonLoading(button, isLoading, label = "Chargement…") {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalLabel = button.innerHTML;
    button.disabled = true;
    button.classList.add("is-loading");
    button.innerHTML = `<span class="button-spinner" aria-hidden="true"></span><span>${esc(label)}</span>`;
  } else {
    button.disabled = false;
    button.classList.remove("is-loading");
    if (button.dataset.originalLabel) button.innerHTML = button.dataset.originalLabel;
  }
}

export function toast(message, kind = "success", title = null) {
  const root = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = `cds--toast-notification cds--toast-notification--${kind}`;
  el.setAttribute("role", "status");
  el.innerHTML = `
    <div class="cds--toast-notification__details">
      <div class="cds--toast-notification__title">${esc(title || (kind === "error" ? "Erreur" : "Succès"))}</div>
      <div class="cds--toast-notification__subtitle">${esc(message)}</div>
    </div>
    <button class="cds--toast-notification__close-button" type="button" aria-label="Fermer">
      ${icon("close", 20, "cds--toast-notification__close-icon")}
    </button>`;
  const remove = () => el.remove();
  el.querySelector("button").addEventListener("click", remove);
  root.appendChild(el);
  setTimeout(remove, 4500);
}

/**
 * Modale Carbon générique.
 * onConfirm(modalEl) renvoie la valeur de résolution, ou undefined pour garder la modale ouverte.
 * Résout avec null si l'utilisateur annule.
 */
export function openModal({
  title, body, confirmLabel = "Confirmer", cancelLabel = "Annuler",
  danger = false, hideFooter = false, size = "sm", expandable = false,
  onOpen = () => {}, onConfirm = () => true,
}) {
  return new Promise((resolve) => {
    const root = document.getElementById("modal-root");
    const previouslyFocused = document.activeElement;

    root.innerHTML = `
      <div class="cds--modal is-visible" role="presentation">
        <div class="cds--modal-container cds--modal-container--${esc(size)}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="cds--modal-header">
            <h2 class="cds--modal-header__heading" id="modal-title">${esc(title)}</h2>
            <button class="cds--modal-close-button cds--modal-close" type="button" aria-label="Fermer" data-cancel>
              ${icon("close", 20, "cds--modal-close__icon")}
            </button>
          </div>
          ${expandable ? `
            <button class="cds--modal-close-button cds--modal-expand" type="button" aria-label="Agrandir la fenêtre" aria-pressed="false" data-expand>
              ${icon("maximize", 20, "cds--modal-expand__icon")}
            </button>` : ""}
          <div class="cds--modal-content">${body}</div>
          <div class="cds--modal-footer" ${hideFooter ? "hidden" : ""}>
            <button class="cds--btn cds--btn--secondary" type="button" data-cancel>${esc(cancelLabel)}</button>
            <button class="cds--btn ${danger ? "cds--btn--danger" : "cds--btn--primary"}" type="button" data-confirm>${esc(confirmLabel)}</button>
          </div>
        </div>
      </div>`;

    const modal = root.firstElementChild;

    const finish = (value) => {
      document.removeEventListener("keydown", onKey);
      root.innerHTML = "";
      previouslyFocused?.focus?.();
      resolve(value);
    };
    const confirm = async () => {
      const confirmButton = modal.querySelector("[data-confirm]");
      if (confirmButton.disabled) return;
      setButtonLoading(confirmButton, true);
      try {
        const value = await onConfirm(modal);
        if (value !== undefined) finish(value);
      } finally {
        if (modal.isConnected) setButtonLoading(confirmButton, false);
      }
    };
    const onKey = (event) => {
      if (event.key === "Escape") finish(null);
      if (event.key === "Enter" && event.target.tagName === "INPUT") {
        event.preventDefault();
        confirm();
      }
    };

    modal.addEventListener("click", (event) => {
      if (event.target === modal || event.target.closest("[data-cancel]")) finish(null);
    });
    const expandButton = modal.querySelector("[data-expand]");
    if (expandButton) {
      expandButton.addEventListener("click", () => {
        const container = modal.querySelector(".cds--modal-container");
        const expanded = !container.classList.contains("is-expanded");
        container.classList.toggle("is-expanded", expanded);
        modal.classList.toggle("is-expanded", expanded);
        expandButton.setAttribute("aria-pressed", String(expanded));
        expandButton.setAttribute("aria-label", expanded ? "Réduire la fenêtre" : "Agrandir la fenêtre");
        expandButton.innerHTML = icon(expanded ? "minimize" : "maximize", 20, "cds--modal-expand__icon");
      });
    }
    modal.querySelector("[data-confirm]").addEventListener("click", confirm);
    document.addEventListener("keydown", onKey);
    onOpen(modal);
    (modal.querySelector("input") || modal.querySelector("[data-confirm]")).focus();
  });
}

export async function confirmModal({ title, text, confirmLabel = "Supprimer", danger = true }) {
  const result = await openModal({
    title, confirmLabel, danger,
    body: `<p>${esc(text)}</p>`,
  });
  return result === true;
}

export function promptModal({ title, label, value = "", confirmLabel = "Enregistrer" }) {
  return openModal({
    title, confirmLabel,
    body: `
      <div class="cds--form-item">
        <label class="cds--label" for="modal-input">${esc(label)}</label>
        <div class="cds--text-input__field-wrapper">
          <input id="modal-input" class="cds--text-input" type="text" maxlength="120" value="${esc(value)}">
        </div>
        <div class="field-error" hidden>Ce champ est obligatoire.</div>
      </div>`,
    onConfirm: (modal) => {
      const input = modal.querySelector("#modal-input");
      const text = input.value.trim();
      if (!text) {
        input.classList.add("cds--text-input--invalid");
        modal.querySelector(".field-error").hidden = false;
        input.focus();
        return undefined;
      }
      return text;
    },
  });
}