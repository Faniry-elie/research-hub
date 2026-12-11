import { esc, formatDate, icon, kindColor, kindLabel, fieldLabels } from "./utils.js";

export function inlineError(message) {
  return `
    <div class="cds--inline-notification cds--inline-notification--error" role="alert">
      <div class="cds--inline-notification__details">
        <div class="cds--inline-notification__text-wrapper">
          <p class="cds--inline-notification__title">Erreur</p>
          <p class="cds--inline-notification__subtitle">${esc(message)}</p>
        </div>
      </div>
    </div>`;
}

export function kindTag(kind) {
  return `<span class="cds--tag cds--tag--${kindColor(kind)}">${kindLabel(kind)}</span>`;
}

export function selectField(id, label, optionsHtml, extra = "") {
  return `
    <div class="cds--form-item">
      <div class="cds--select">
        <label class="cds--label" for="${id}">${esc(label)}</label>
        <div class="cds--select-input__wrapper">
          <select id="${id}" class="cds--select-input" ${extra}>${optionsHtml}</select>
          ${icon("chevron-down", 16, "cds--select__arrow")}
        </div>
      </div>
    </div>`;
}

export const option = (value, label, selected) =>
  `<option value="${esc(value)}" ${String(selected) === String(value) ? "selected" : ""}>${esc(label)}</option>`;

export function entryListItem(entry) {
  const labels = fieldLabels(entry.kind);
  const block = (label, text) =>
    text
      ? `<p class="entry-row__preview"><span class="entry-row__label">${esc(label)}</span><span class="entry-row__excerpt">${esc(text)}</span></p>`
      : "";
  const topic = entry.topic_name
    ? `<a href="#/entries?topic_id=${entry.topic_id}">${esc(entry.topic_name)}</a>`
    : "<span>Sans sujet</span>";

  return `
    <li class="entry-row">
      <div class="entry-row__content">
        <div class="entry-row__head">
          <h3 class="entry-row__title"><button type="button" data-entry-id="${entry.id}">${esc(entry.title)}</button></h3>
          <div class="entry-tags">
            ${kindTag(entry.kind)}
            <span class="cds--tag cds--tag--gray">${esc(entry.source)}</span>
          </div>
        </div>
        ${block(labels.question, entry.question_preview)}
        ${block(labels.answer, entry.answer_preview)}
      </div>
      <footer class="entry-row__meta">
        ${topic}
        <time datetime="${esc(entry.created_at)}">${formatDate(entry.created_at)}</time>
      </footer>
    </li>`;
}

export function emptyState({ title, text, actionHref, actionLabel, actionId }) {
  return `
    <div class="empty">
      <h2 class="empty__title">${esc(title)}</h2>
      <p class="empty__text">${esc(text)}</p>
      ${
        actionHref || actionId
          ? actionId
            ? `<button id="${esc(actionId)}" class="cds--btn cds--btn--primary" type="button"><span>${esc(actionLabel)}</span>${icon("add", 16, "cds--btn__icon")}</button>`
            : `<a class="cds--btn cds--btn--primary" href="${actionHref}"><span>${esc(actionLabel)}</span>${icon("add", 16, "cds--btn__icon")}</a>`
          : ""
      }
    </div>`;
}