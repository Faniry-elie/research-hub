import { api } from "../api.js";
import { kindTag } from "../components.js";
import { confirmModal, toast } from "../ui.js";
import { esc, fieldLabels, formatDate, icon, renderMarkdown, safeUrl, splitTags } from "../utils.js";
export async function entryDetailView(root, ctx) {
  const id = Number(ctx.args[0]);
  const entry = await api.entries.get(id);
  if (ctx.isStale()) return;

  const labels = fieldLabels(entry.kind);
  const link = safeUrl(entry.url);
  const tags = splitTags(entry.tags);

    const section = (key, title, text, markdown = false) => `
    <section class="cds--tile detail-section detail-section--${key}">
      <div class="detail-section__head">
        <h2 class="detail-section__title">${esc(title)}</h2>
        ${
          text
            ? `<button class="cds--btn cds--btn--ghost cds--btn--sm" type="button" data-copy="${key}">
                 <span>Copier</span>${icon("copy", 16, "cds--btn__icon")}
               </button>`
            : ""
        }
      </div>
      ${
        !text
          ? `<p class="prose prose--empty">Rien n'a été enregistré ici.</p>`
          : markdown
            ? `<div class="markdown">${renderMarkdown(text)}</div>`
            : `<p class="prose">${esc(text)}</p>`
      }
    </section>`;

  root.innerHTML = `
    <a class="back-link" href="#/entries">${icon("arrow-left")}<span>Toutes les entrées</span></a>

    <header class="page-header">
      <div class="page-header__main">
        <div class="entry-card__tags" style="margin-bottom:0.75rem">
          ${kindTag(entry.kind)}
          <span class="cds--tag cds--tag--gray">${esc(entry.source)}</span>
        </div>
        <h1 class="page-title">${esc(entry.title)}</h1>
      </div>
      <div class="page-actions">
        <a class="cds--btn cds--btn--tertiary" href="#/entries/${id}/edit">
          <span>Modifier</span>${icon("edit", 16, "cds--btn__icon")}
        </a>
        <button class="cds--btn cds--btn--danger--tertiary" id="btn-delete" type="button">
          <span>Supprimer</span>${icon("trash", 16, "cds--btn__icon")}
        </button>
      </div>
    </header>

    <div class="detail-layout">
      <div class="detail-main">
        ${section("question", labels.question, entry.question)}
        ${section("answer", labels.answer, entry.answer, entry.kind === "ai")}
      </div>

      <aside class="cds--tile detail-meta" aria-label="Informations">
        <dl class="meta-list">
          <div><dt>Source</dt><dd><a href="#/entries?source=${encodeURIComponent(entry.source)}">${esc(entry.source)}</a></dd></div>
          <div><dt>Sujet</dt><dd>${
            entry.topic_name
              ? `<a href="#/entries?topic_id=${entry.topic_id}">${esc(entry.topic_name)}</a>`
              : "Aucun"
          }</dd></div>
          ${
            link
              ? `<div><dt>${esc(labels.url)}</dt><dd><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Ouvrir le lien ${icon("launch", 16)}</a></dd></div>`
              : ""
          }
          ${
            tags.length
              ? `<div><dt>Tags</dt><dd>${tags
                  .map((t) => `<a class="cds--tag cds--tag--cool-gray" href="#/entries?q=${encodeURIComponent(t)}">${esc(t)}</a>`)
                  .join("")}</dd></div>`
              : ""
          }
          <div><dt>Créée le</dt><dd>${formatDate(entry.created_at, true)}</dd></div>
          <div><dt>Modifiée le</dt><dd>${formatDate(entry.updated_at, true)}</dd></div>
        </dl>
      </aside>
    </div>`;

  root.querySelectorAll("[data-copy]").forEach((button) =>
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(entry[button.dataset.copy] || "");
        toast("Copié dans le presse-papiers.");
      } catch {
        toast("Impossible de copier automatiquement.", "error");
      }
    })
  );

  root.querySelector("#btn-delete").addEventListener("click", async () => {
    const ok = await confirmModal({
      title: "Supprimer cette entrée ?",
      text: `« ${entry.title} » sera définitivement supprimée.`,
    });
    if (!ok) return;
    try {
      await api.entries.remove(id);
      toast("Entrée supprimée.");
      location.hash = "#/entries";
    } catch (err) {
      toast(err.message, "error");
    }
  });
}