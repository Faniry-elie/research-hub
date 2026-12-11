import { inlineError } from "./components.js";
import { loadingHTML, setPageLoading } from "./ui.js";
import { dashboardView } from "./views/dashboard.js";
import { entriesView } from "./views/entries.js";
import { openEntryDetailModal } from "./views/entryDetail.js";
import { openEntryFormModal } from "./views/entryForm.js";
import { topicsView } from "./views/topics.js";

const view = document.getElementById("view");
const sidenav = document.getElementById("sidenav");
const overlay = document.getElementById("overlay");
const menuButton = document.getElementById("menu-toggle");
const desktopNavigation = window.matchMedia("(min-width: 66rem)");

const routes = [
  { pattern: /^\/$/, view: dashboardView, nav: "dashboard", title: "Tableau de bord" },
  { pattern: /^\/entries$/, view: entriesView, nav: "entries", title: "Entrées" },
  { pattern: /^\/entries\/new$/, view: legacyEntryModal, nav: "entries", title: "Entrées" },
  { pattern: /^\/entries\/(\d+)$/, view: legacyEntryModal, nav: "entries", title: "Entrées" },
  { pattern: /^\/entries\/(\d+)\/edit$/, view: legacyEditEntryModal, nav: "entries", title: "Entrées" },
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

async function legacyEntryModal(root, ctx, isEdit = false) {
  await entriesView(root, ctx);
  if (ctx.isStale()) return;
  setPageLoading(false);
  history.replaceState(null, "", "#/entries");
  const id = ctx.args[0] ? Number(ctx.args[0]) : null;
  if (id && isEdit) {
    await openEntryFormModal({ id, onSaved: () => entriesView(root, ctx) });
  } else if (id) {
    await openEntryDetailModal(id, { onChanged: () => entriesView(root, ctx) });
  } else {
    await openEntryFormModal({ onSaved: () => entriesView(root, ctx) });
  }
}

async function legacyEditEntryModal(root, ctx) {
  await legacyEntryModal(root, ctx, true);
}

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

  setMenu(false);
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (found && link.dataset.nav === found.route.nav) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  view.innerHTML = loadingHTML();
  setPageLoading(true);
  window.scrollTo(0, 0);

  if (!found) {
    document.title = "Page introuvable · Research Hub";
    view.innerHTML = inlineError("Cette page n'existe pas.");
    setPageLoading(false);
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
  } catch (err) {
    if (!ctx.isStale()) view.innerHTML = inlineError(err.message);
  } finally {
    if (!ctx.isStale()) setPageLoading(false);
  }
}

window.addEventListener("hashchange", render);
render();