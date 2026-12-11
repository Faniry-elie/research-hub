import { api } from "../api.js";
import { entryListItem, emptyState } from "../components.js";
import { esc, icon } from "../utils.js";
import { openEntryDetailModal } from "./entryDetail.js";
import { openEntryFormModal } from "./entryForm.js";

export async function dashboardView(root, ctx) {
  const stats = await api.stats();
  if (ctx.isStale()) return;

  const max = Math.max(1, ...stats.by_source.map((s) => s.n));

  root.innerHTML = `
    <header class="page-header">
      <div class="page-header__main">
        <h1 class="page-title">Tableau de bord</h1>
        <p class="page-subtitle">Retrouvez où vous avez posé une question et ce qu'on vous a répondu.</p>
      </div>
      <button class="cds--btn cds--btn--primary" id="btn-new-entry" type="button">
        <span>Nouvelle entrée</span>${icon("add", 16, "cds--btn__icon")}
      </button>
    </header>

    <form class="hero-search" id="hero-search" role="search">
      <div class="cds--search cds--search--lg">
        <div class="cds--search-magnifier">${icon("search", 16, "cds--search-magnifier-icon")}</div>
        <label for="hero-q" class="cds--label">Rechercher</label>
        <input id="hero-q" class="cds--search-input" type="text" role="searchbox" autocomplete="off"
               placeholder="Rechercher dans toutes vos recherches et chats IA…">
      </div>
    </form>

    <dl class="stats-list" aria-label="Statistiques">
      <div class="stat"><dt class="stat__label">Entrées au total</dt><dd class="stat__value">${stats.total}</dd></div>
      <div class="stat"><dt class="stat__label">Chats IA</dt><dd class="stat__value">${stats.ai}</dd></div>
      <div class="stat"><dt class="stat__label">Recherches web</dt><dd class="stat__value">${stats.web}</dd></div>
      <div class="stat"><dt class="stat__label">Sujets</dt><dd class="stat__value">${stats.topics}</dd></div>
    </dl>

    <div class="dashboard-grid">
      <section aria-labelledby="recent-title">
        <h2 class="section-title" id="recent-title">Dernières entrées</h2>
        ${
          stats.recent.length
            ? `<ul class="entries-list">${stats.recent.map(entryListItem).join("")}</ul>`
            : emptyState({
                title: "Aucune entrée pour le moment",
                text: "Ajoutez votre première recherche ou conversation avec une IA pour commencer.",
                actionId: "btn-empty-new-entry",
                actionLabel: "Créer une entrée",
              })
        }
      </section>

      <section aria-labelledby="sources-title">
        <h2 class="section-title" id="sources-title">Répartition par source</h2>
        <div>
          ${
            stats.by_source.length
              ? `<ul class="source-list">${stats.by_source
                  .map(
                    (s) => `
                <li>
                  <div class="source-list__row"><a href="#/entries?source=${encodeURIComponent(s.source)}">${esc(s.source)}</a><span>${s.n}</span></div>
                  <div class="bar"><span style="width:${Math.round((s.n / max) * 100)}%"></span></div>
                </li>`
                  )
                  .join("")}</ul>`
              : `<p class="page-subtitle">Pas encore de données.</p>`
          }
        </div>
      </section>
    </div>`;

  root.querySelector("#hero-search").addEventListener("submit", (event) => {
    event.preventDefault();
    const q = root.querySelector("#hero-q").value.trim();
    location.hash = q ? `#/entries?q=${encodeURIComponent(q)}` : "#/entries";
  });

  const refresh = () => dashboardView(root, ctx);
  const openCreateModal = () => openEntryFormModal({ onSaved: refresh });
  root.querySelector("#btn-new-entry").addEventListener("click", openCreateModal);
  root.onclick = (event) => {
    if (event.target.closest("#btn-empty-new-entry")) openCreateModal();
    const entryButton = event.target.closest("[data-entry-id]");
    if (entryButton) openEntryDetailModal(Number(entryButton.dataset.entryId), { onChanged: refresh });
  };
}