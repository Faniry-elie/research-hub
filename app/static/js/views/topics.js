import { api } from "../api.js";
import { emptyState, option, selectField } from "../components.js";
import { confirmModal, promptModal, toast } from "../ui.js";
import { esc, icon } from "../utils.js";

const SORT_OPTIONS = ["name_asc", "name_desc", "modified_desc", "modified_asc"];

export async function topicsView(root, ctx) {
  const state = {
    sort: SORT_OPTIONS.includes(ctx.params.sort) ? ctx.params.sort : "name_asc",
  };
  const topics = await api.topics.list({ sort: state.sort });
  if (ctx.isStale()) return;

  root.innerHTML = `
    <header class="page-header">
      <div class="page-header__main">
        <h1 class="page-title">Sujets</h1>
        <p class="page-subtitle">Regroupez vos recherches et conversations par thème, puis trie-les.</p>
      </div>
      <button class="cds--btn cds--btn--primary" id="btn-new-topic" type="button">
        <span>Nouveau sujet</span>${icon("add", 16, "cds--btn__icon")}
      </button>
    </header>

    <form class="toolbar toolbar--topics" id="topic-filters">
      <div class="toolbar__field">${selectField("f-topic-sort", "Trier par",
        option("name_asc", "Nom (A à Z)", state.sort) +
        option("name_desc", "Nom (Z à A)", state.sort) +
        option("modified_desc", "Dernière modification (plus récente)", state.sort) +
        option("modified_asc", "Dernière modification (plus ancienne)", state.sort))}</div>
    </form>

    ${
      topics.length
        ? `<ul class="topics-list">${topics
            .map(
              (t) => `
          <li class="topic-row">
            <div class="topic-row__info">
              <h2 class="topic-row__name">${esc(t.name)}</h2>
              <span class="cds--tag cds--tag--blue">${t.entries_count} ${t.entries_count > 1 ? "entrées" : "entrée"}</span>
            </div>
            <div class="topic-row__actions">
              <a class="cds--btn cds--btn--ghost cds--btn--sm" href="#/entries?topic_id=${t.id}">Voir</a>
              <button class="cds--btn cds--btn--ghost cds--btn--sm" type="button" data-action="rename" data-id="${t.id}" data-name="${esc(t.name)}">Renommer</button>
              <button class="cds--btn cds--btn--danger--ghost cds--btn--sm" type="button" data-action="delete" data-id="${t.id}" data-name="${esc(t.name)}" data-count="${t.entries_count}">Supprimer</button>
            </div>
          </li>`
            )
            .join("")}</ul>`
        : emptyState({
            title: "Aucun sujet",
            text: "Créez un sujet pour regrouper les réponses de plusieurs IA sur une même question.",
          })
    }`;

  const refresh = () => {
    ctx.params.sort = state.sort;
    return topicsView(root, ctx);
  };

  root.querySelector("#topic-filters").addEventListener("submit", (event) => event.preventDefault());
  root.querySelector("#f-topic-sort").addEventListener("change", (event) => {
    state.sort = event.target.value;
    ctx.params.sort = state.sort;
    history.replaceState(null, "", `#/topics?sort=${encodeURIComponent(state.sort)}`);
    refresh();
  });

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