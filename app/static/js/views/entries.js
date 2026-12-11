import { api, toQuery } from "../api.js";
import { emptyState, entryListItem, inlineError, option, selectField } from "../components.js";
import { debounce, esc, icon } from "../utils.js";
import { openEntryDetailModal } from "./entryDetail.js";
import { openEntryFormModal } from "./entryForm.js";

export async function entriesView(root, ctx) {
  const [topics, sources] = await Promise.all([api.topics.list(), api.sources.list()]);
  if (ctx.isStale()) return;

  const state = {
    q: ctx.params.q || "",
    kind: ctx.params.kind || "",
    source: ctx.params.source || "",
    topic_id: ctx.params.topic_id || "",
    page: Number(ctx.params.page) || 1,
  };

  root.innerHTML = `
    <header class="page-header">
      <div class="page-header__main">
        <h1 class="page-title">Toutes les entrées</h1>
        <p class="page-subtitle">Filtrez par mot-clé, type, source ou sujet.</p>
      </div>
      <button class="cds--btn cds--btn--primary" id="btn-new-entry" type="button">
        <span>Nouvelle entrée</span>${icon("add", 16, "cds--btn__icon")}
      </button>
    </header>

    <form class="toolbar" id="filters" role="search">
      <div class="toolbar__field toolbar__field--search">
        <label class="cds--label" for="f-q">Recherche</label>
        <div class="cds--search cds--search--md">
          <div class="cds--search-magnifier">${icon("search", 16, "cds--search-magnifier-icon")}</div>
          <input id="f-q" class="cds--search-input" type="text" role="searchbox" autocomplete="off"
                 placeholder="Mots-clés…" value="${esc(state.q)}">
          <button class="cds--search-close ${state.q ? "" : "cds--search-close--hidden"}" id="f-clear" type="button" aria-label="Effacer la recherche">
            ${icon("close", 16)}
          </button>
        </div>
      </div>
      <div class="toolbar__field">${selectField("f-kind", "Type",
        option("", "Tous", state.kind) + option("ai", "Chats IA", state.kind) + option("web", "Recherches web", state.kind))}</div>
      <div class="toolbar__field">${selectField("f-source", "Source",
        option("", "Toutes", state.source) + sources.map((s) => option(s, s, state.source)).join(""))}</div>
      <div class="toolbar__field">${selectField("f-topic", "Sujet",
        option("", "Tous", state.topic_id) + topics.map((t) => option(t.id, t.name, state.topic_id)).join(""))}</div>
    </form>

    <p class="results-meta" id="meta" aria-live="polite"></p>
    <div id="results" aria-busy="true"></div>
    <nav class="pager" id="pager" aria-label="Pagination"></nav>`;

  const $ = (selector) => root.querySelector(selector);
  const input = $("#f-q");
  const clear = $("#f-clear");
  let requestId = 0;

  function syncUrl() {
    const query = toQuery({ ...state, page: state.page > 1 ? state.page : "" });
    history.replaceState(null, "", `#/entries${query}`);
  }

  function renderResults(data) {
    const { items, total, page, pages } = data;
    $("#meta").textContent =
      `${total} ${total > 1 ? "entrées" : "entrée"}` + (state.q ? ` pour « ${state.q} »` : "");

    $("#results").innerHTML = items.length
      ? `<ul class="entries-list">${items.map(entryListItem).join("")}</ul>`
      : emptyState({
          title: "Aucun résultat",
          text: "Essayez d'autres mots-clés ou retirez certains filtres.",
          actionId: "btn-empty-new-entry",
          actionLabel: "Créer une entrée",
        });

    $("#pager").innerHTML =
      pages > 1
        ? `<button class="cds--btn cds--btn--ghost cds--btn--sm" type="button" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>Précédent</button>
           <span>Page ${page} sur ${pages}</span>
           <button class="cds--btn cds--btn--ghost cds--btn--sm" type="button" data-page="${page + 1}" ${page >= pages ? "disabled" : ""}>Suivant</button>`
        : "";
  }

  async function load() {
    const id = ++requestId;
    syncUrl();
    $("#results").setAttribute("aria-busy", "true");
    $("#results").classList.add("is-loading");
    try {
      const data = await api.entries.list(state);
      if (id !== requestId || ctx.isStale()) return;
      renderResults(data);
    } catch (err) {
      if (id === requestId && !ctx.isStale()) $("#results").innerHTML = inlineError(err.message);
    } finally {
      if (id === requestId) {
        $("#results").setAttribute("aria-busy", "false");
        $("#results").classList.remove("is-loading");
      }
    }
  }

  const search = debounce(() => {
    state.q = input.value.trim();
    state.page = 1;
    load();
  }, 300);

  input.addEventListener("input", () => {
    clear.classList.toggle("cds--search-close--hidden", !input.value);
    search();
  });
  clear.addEventListener("click", () => {
    input.value = "";
    clear.classList.add("cds--search-close--hidden");
    state.q = "";
    state.page = 1;
    load();
    input.focus();
  });

  $("#filters").addEventListener("submit", (event) => event.preventDefault());
  [["#f-kind", "kind"], ["#f-source", "source"], ["#f-topic", "topic_id"]].forEach(([selector, key]) => {
    $(selector).addEventListener("change", (event) => {
      state[key] = event.target.value;
      state.page = 1;
      load();
    });
  });

  $("#pager").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button || button.disabled) return;
    state.page = Number(button.dataset.page);
    load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const openCreateModal = () =>
    openEntryFormModal({ onSaved: () => load() });
  root.querySelector("#btn-new-entry").addEventListener("click", openCreateModal);
  root.onclick = (event) => {
    const createButton = event.target.closest("#btn-empty-new-entry");
    if (createButton) openCreateModal();
    const entryButton = event.target.closest("[data-entry-id]");
    if (entryButton) openEntryDetailModal(Number(entryButton.dataset.entryId), { onChanged: load });
  };

  load();
}