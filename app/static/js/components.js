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

export function entryCard(entry) {
  const labels = fieldLabels(entry.kind);
  const block = (label, text) =>
    text
      ? `<p class="entry-card__block"><span class="entry-card__label">${esc(label)}</span><span class="entry-card__text">${esc(text)}</span></p>`
      : "";
  const topic = entry.topic_name
    ? `<a href="#/entries?topic_id=${entry.topic_id}">${esc(entry.topic_name)}</a>`
    : "<span>Sans sujet</span>";

  return `
    <article class="cds--tile entry-card">
      <div class="entry-card__tags">
        ${kindTag(entry.kind)}
        <span class="cds--tag cds--tag--gray">${esc(entry.source)}</span>
      </div>
      <h3 class="entry-card__title"><a href="#/entries/${entry.id}">${esc(entry.title)}</a></h3>
      ${block(labels.question, entry.question_preview)}
      ${block(labels.answer, entry.answer_preview)}
      <footer class="entry-card__meta">
        ${topic}
        <time datetime="${esc(entry.created_at)}">${formatDate(entry.created_at)}</time>
      </footer>
    </article>`;
}

export function emptyState({ title, text, actionHref, actionLabel }) {
  return `
    <div class="cds--tile empty">
      <h2 class="empty__title">${esc(title)}</h2>
      <p class="empty__text">${esc(text)}</p>
      ${
        actionHref
          ? `<a class="cds--btn cds--btn--primary" href="${actionHref}"><span>${esc(actionLabel)}</span>${icon("add", 16, "cds--btn__icon")}</a>`
          : ""
      }
    </div>`;
}