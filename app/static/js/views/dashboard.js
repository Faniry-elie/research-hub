import { api } from "../api.js";
import { entryListItem, emptyState } from "../components.js";
import { esc, icon } from "../utils.js";

const SOURCE_COLORS = ["#b42318", "#b54708", "#7a8f00", "#067647", "#007c91", "#175cd3", "#6941c6", "#c11574"];
const SOURCE_BRANDS = [
  {
    pattern: /\bchatgpt\b|\bopenai\b/,
    color: "#111111",
    chartColors: ["#111111", "#ffffff", "#111111"],
    legendBackground: "linear-gradient(135deg, #111111, #ffffff, #111111)",
  },
  { pattern: /\bclaude\b/, color: "#d97757" },
  { pattern: /\bdeepseek\b/, color: "#4d6bfe" },
  {
    pattern: /\bgemini\b/,
    color: "#4285f4",
    chartColors: ["#4285f4", "#34a853", "#fbbc05", "#ea4335"],
    legendBackground: "linear-gradient(135deg, #4285f4, #34a853, #fbbc05, #ea4335)",
  },
  {
    pattern: /\bcopilot\b/,
    color: "#0f6cbd",
    chartColors: ["#0f6cbd", "#7553c0", "#d74654"],
    legendBackground: "linear-gradient(135deg, #0f6cbd, #7553c0, #d74654)",
  },
  { pattern: /\bperplexity\b/, color: "#20a6a8" },
  { pattern: /\bmistral\b|\ble chat\b/, color: "#f15a24" },
  {
    pattern: /\bgrok\b/,
    color: "#555b66",
    chartColors: ["#30343b", "#f4f4f4", "#30343b"],
    legendBackground: "linear-gradient(135deg, #30343b, #f4f4f4, #30343b)",
  },
  {
    pattern: /^google$/,
    color: "#4285f4",
    chartColors: ["#4285f4", "#34a853", "#fbbc05", "#ea4335"],
    legendBackground: "linear-gradient(135deg, #4285f4, #34a853, #fbbc05, #ea4335)",
  },
];

function sourceBrand(source, fallbackColor) {
  const normalizedSource = source.trim().toLowerCase();
  const brand = SOURCE_BRANDS.find(({ pattern }) => pattern.test(normalizedSource));
  return {
    chartColors: brand?.chartColors || [brand?.color || fallbackColor],
    legendBackground: brand?.legendBackground || brand?.color || fallbackColor,
  };
}

export async function dashboardView(root, ctx) {
  const stats = await api.stats();
  if (ctx.isStale()) return;

  const sourceTotal = stats.by_source.reduce((total, source) => total + source.n, 0);
  let sourcePercentage = 0;
  const sourceSegments = stats.by_source.map((source, index) => {
    const start = sourcePercentage;
    sourcePercentage += (source.n / sourceTotal) * 100;
    const end = index === stats.by_source.length - 1 ? 100 : sourcePercentage;
    const brand = sourceBrand(source.source, SOURCE_COLORS[index % SOURCE_COLORS.length]);
    return {
      ...source,
      ...brand,
      percentage: Math.round((source.n / sourceTotal) * 100),
      start,
      end,
    };
  });
  const sourceGradient = sourceSegments
    .flatMap((source) => {
      if (source.chartColors.length === 1) {
        return [`${source.chartColors[0]} ${source.start}% ${source.end}%`];
      }
      return source.chartColors.map((color, index) => {
        const stop = source.start + ((source.end - source.start) * index) / (source.chartColors.length - 1);
        return `${color} ${stop}%`;
      });
    })
    .join(", ");
  const sourceDescription = sourceSegments
    .map((source) => `${source.source} : ${source.n} (${source.percentage} %)`)
    .join(", ");

  root.innerHTML = `
    <header class="page-header">
      <div class="page-header__main">
        <h1 class="page-title">Tableau de bord</h1>
        <p class="page-subtitle">Retrouvez où vous avez posé une question et ce qu'on vous a répondu.</p>
      </div>
      <a class="cds--btn cds--btn--primary" href="#/entries/new">
        <span>Nouvelle entrée</span>${icon("add", 16, "cds--btn__icon")}
      </a>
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
                actionHref: "#/entries/new",
                actionLabel: "Créer une entrée",
              })
        }
      </section>

      <section aria-labelledby="sources-title">
        <h2 class="section-title" id="sources-title">Répartition par source</h2>
        <div>
          ${
            sourceSegments.length
              ? `<div class="source-chart">
                  <div class="source-chart__pie" role="img" aria-label="Diagramme circulaire : ${esc(sourceDescription)}" style="background: conic-gradient(${sourceGradient})"></div>
                  <ul class="source-list">${sourceSegments
                  .map(
                    (source) => `
                    <li>
                      <div class="source-list__row">
                        <span class="source-list__label">
                          <span class="source-list__swatch" style="background:${source.legendBackground}" aria-hidden="true"></span>
                          <a href="#/entries?source=${encodeURIComponent(source.source)}">${esc(source.source)}</a>
                        </span>
                        <span>${source.n} (${source.percentage} %)</span>
                      </div>
                    </li>`
                  )
                  .join("")}</ul>
                </div>`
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
}