import { api } from "../api.js";
import { emptyState } from "../components.js";
import { confirmModal, promptModal, toast } from "../ui.js";
import { esc, icon } from "../utils.js";

export async function topicsView(root, ctx) {
  const topics = await api.topics.list();
  if (ctx.isStale()) return;

  root.innerHTML = `
    <header class="page-header">
      <div class="page-header__main">
        <h1 class="page-title">Sujets</h1>
        <p class="page-subtitle">Regroupez vos recherches et conversations par thème.</p>
      </div>
      <button class="cds--btn cds--btn--primary" id="btn-new-topic" type="button">
        <span>Nouveau sujet</span>${icon("add", 16, "cds--btn__icon")}
      </button>
    </header>

    ${
      topics.length
        ? `<div class="entries-grid">${topics
            .map(
              (t) => `
          <article class="cds--tile topic-card">
            <div>
              <h2 class="topic-card__name">${esc(t.name)}</h2>
              <span class="cds--tag cds--tag--blue">${t.entries_count} ${t.entries_count > 1 ? "entrées" : "entrée"}</span>
            </div>
            <div class="topic-card__actions">
              <a class="cds--btn cds--btn--ghost cds--btn--sm" href="#/entries?topic_id=${t.id}">Voir</a>
              <button class="cds--btn cds--btn--ghost cds--btn--sm" type="button" data-action="rename" data-id="${t.id}" data-name="${esc(t.name)}">Renommer</button>
              <button class="cds--btn cds--btn--danger--ghost cds--btn--sm" type="button" data-action="delete" data-id="${t.id}" data-name="${esc(t.name)}" data-count="${t.entries_count}">Supprimer</button>
            </div>
          </article>`
            )
            .join("")}</div>`
        : emptyState({
            title: "Aucun sujet",
            text: "Créez un sujet pour regrouper les réponses de plusieurs IA sur une même question.",
          })
    }`;

  const refresh = () => topicsView(root, ctx);

  root.querySelector("#btn-new-topic").addEventListener("click", async () => {
    const name = await promptModal({ title: "Nouveau sujet", label: "Nom du sujet", confirmLabel: "Créer" });
    if (!name) return;
    try {
      await api.topics.create(name);
      toast("Sujet créé.");
      refresh();
    } catch (err) {
      toast(err.message, "error");
    }
  });

  root.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, id, name, count } = button.dataset;

    try {
      if (action === "rename") {
        const next = await promptModal({ title: "Renommer le sujet", label: "Nom du sujet", value: name });
        if (!next || next === name) return;
        await api.topics.update(id, next);
        toast("Sujet renommé.");
        refresh();
      }
      if (action === "delete") {
        const ok = await confirmModal({
          title: "Supprimer ce sujet ?",
          text: `Le sujet « ${name} » sera supprimé. Les ${count} entrées liées sont conservées mais n'auront plus de sujet.`,
        });
        if (!ok) return;
        await api.topics.remove(id);
        toast("Sujet supprimé.");
        refresh();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  }, { once: false, signal: ctx.signal });
}