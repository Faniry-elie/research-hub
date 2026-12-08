import { inlineError } from "./components.js";
import { loadingHTML } from "./ui.js";
import { dashboardView } from "./views/dashboard.js";
import { entriesView } from "./views/entries.js";
import { entryDetailView } from "./views/entryDetail.js";
import { entryFormView } from "./views/entryForm.js";
import { topicsView } from "./views/topics.js";

const view = document.getElementById("view");
const sidenav = document.getElementById("sidenav");
const overlay = document.getElementById("overlay");
const menuButton = document.getElementById("menu-toggle");
const header = document.querySelector(".cds--header");
const desktopNavigation = window.matchMedia("(min-width: 66rem)");
const ENTRY_DETAIL_NAV_IDLE_DELAY = 2000;
let entryDetailNavIdleTimer = null;

const routes = [
  { pattern: /^\/$/, view: dashboardView, nav: "dashboard", title: "Tableau de bord" },
  { pattern: /^\/entries$/, view: entriesView, nav: "entries", title: "Entrées" },
  { pattern: /^\/entries\/new$/, view: entryFormView, nav: "new", title: "Nouvelle entrée" },
  { pattern: /^\/entries\/(\d+)$/, view: entryDetailView, nav: "entries", title: "Détail" },
  { pattern: /^\/entries\/(\d+)\/edit$/, view: entryFormView, nav: "entries", title: "Modifier" },
  { pattern: /^\/topics$/, view: topicsView, nav: "topics", title: "Sujets" },
];

/* ---------- Menu latéral ---------- */
function updateMenuButton() {
  const expanded = desktopNavigation.matches
    ? !sidenav.classList.contains("is-collapsed")
    : sidenav.classList.contains("is-open");
  menuButton.setAttribute("aria-expanded", String(expanded));
  menuButton.setAttribute(
    "aria-label",
    desktopNavigation.matches
      ? (expanded ? "Réduire la navigation" : "Afficher la navigation")
      : (expanded ? "Fermer le menu" : "Ouvrir le menu")
  );
}

function setMenu(open) {
  sidenav.classList.toggle("is-open", open);
  overlay.classList.toggle("is-active", open);
  updateMenuButton();
}
if (localStorage.getItem("sidenav-collapsed") === "true") {
  sidenav.classList.add("is-collapsed");
}
document.body.classList.toggle("sidenav-collapsed", sidenav.classList.contains("is-collapsed"));
updateMenuButton();
menuButton.addEventListener("click", () => {
  if (desktopNavigation.matches) {
    const collapsed = !sidenav.classList.contains("is-collapsed");
    sidenav.classList.toggle("is-collapsed", collapsed);
    document.body.classList.toggle("sidenav-collapsed", collapsed);
    localStorage.setItem("sidenav-collapsed", String(collapsed));
    updateMenuButton();
  } else {
    setMenu(!sidenav.classList.contains("is-open"));
  }
});
overlay.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (event) => event.key === "Escape" && setMenu(false));
desktopNavigation.addEventListener("change", () => {
  setMenu(false);
  updateMenuButton();
});

/* ---------- Masquage du bandeau sur le détail d'une entrée ---------- */
function clearEntryDetailNavIdleTimer() {
  clearTimeout(entryDetailNavIdleTimer);
  entryDetailNavIdleTimer = null;
}

function scheduleEntryDetailNavHide() {
  clearEntryDetailNavIdleTimer();
  if (
    !document.body.classList.contains("entry-detail") ||
    header.contains(document.activeElement)
  ) {
    return;
  }

  entryDetailNavIdleTimer = setTimeout(() => {
    document.body.classList.add("entry-detail-nav-hidden");
  }, ENTRY_DETAIL_NAV_IDLE_DELAY);
}

function revealEntryDetailNav() {
  if (!document.body.classList.contains("entry-detail")) return;
  document.body.classList.remove("entry-detail-nav-hidden");
  scheduleEntryDetailNavHide();
}

document.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch") revealEntryDetailNav();
});
document.addEventListener("keydown", revealEntryDetailNav);
document.addEventListener("focusin", revealEntryDetailNav);
header.addEventListener("focusout", scheduleEntryDetailNavHide);

/* ---------- Thème clair / sombre ---------- */
function applyTheme(theme) {
  document.body.classList.remove("cds--g10", "cds--g100");
  document.body.classList.add(theme === "dark" ? "cds--g100" : "cds--g10");
  document.getElementById("highlight-theme-light").disabled = theme === "dark";
  document.getElementById("highlight-theme-dark").disabled = theme !== "dark";
  localStorage.setItem("theme", theme);
}
applyTheme(
  localStorage.getItem("theme") ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
);
document.getElementById("theme-toggle").addEventListener("click", () =>
  applyTheme(document.body.classList.contains("cds--g100") ? "light" : "dark")
);

/* ---------- Routeur ---------- */
let renderId = 0;
let controller = null;

async function render() {
  const id = ++renderId;
  controller?.abort();
  controller = new AbortController();

  const raw = location.hash.replace(/^#/, "") || "/";
  const [path, query = ""] = raw.split("?");
  const params = Object.fromEntries(new URLSearchParams(query));
  const found = routes
    .map((route) => ({ route, match: path.match(route.pattern) }))
    .find((item) => item.match);

  clearEntryDetailNavIdleTimer();
  const isEntryDetail = Boolean(found && found.route.view === entryDetailView);
  document.body.classList.toggle("entry-detail", isEntryDetail);
  document.body.classList.remove("entry-detail-nav-hidden");

  setMenu(false);
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (found && link.dataset.nav === found.route.nav) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  view.innerHTML = loadingHTML();
  window.scrollTo(0, 0);

  if (!found) {
    document.title = "Page introuvable · Research Hub";
    view.innerHTML = inlineError("Cette page n'existe pas.");
    return;
  }

  document.title = `${found.route.title} · Research Hub`;
  const ctx = {
    args: found.match.slice(1),
    params,
    signal: controller.signal,
    isStale: () => id !== renderId,
  };

  try {
    await found.route.view(view, ctx);
    if (!ctx.isStale() && isEntryDetail) scheduleEntryDetailNavHide();
  } catch (err) {
    if (!ctx.isStale()) view.innerHTML = inlineError(err.message);
  }
}

window.addEventListener("hashchange", render);
render();