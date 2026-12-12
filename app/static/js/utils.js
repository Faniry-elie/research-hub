const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Échappe toute valeur avant de l'insérer dans du HTML. */
export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

export function formatDate(iso, withTime = false) {
  if (!iso) return "";
  const options = withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" };
  return new Intl.DateTimeFormat("fr-FR", options).format(new Date(iso));
}

export const kindLabel = (kind) => (kind === "ai" ? "Chat IA" : "Recherche web");
export const kindColor = (kind) => (kind === "ai" ? "purple" : "teal");

export const fieldLabels = (kind) =>
  kind === "ai"
    ? { question: "Question posée", answer: "Réponse obtenue", url: "Lien de la conversation" }
    : { question: "Requête saisie", answer: "Notes / résultat retenu", url: "URL de la page" };

/** N'autorise que http(s) pour les liens affichés. */
export const safeUrl = (url) => (/^https?:\/\//i.test(url || "") ? url : null);

export const splitTags = (tags) =>
  (tags || "").split(",").map((t) => t.trim()).filter(Boolean);

export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Utiliser le repli pour les navigateurs qui refusent l'accès au presse-papiers.
    }
  }

  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.append(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("Copie impossible.");
}

/* Icônes Carbon (viewBox 32). */
const ICONS = {
  add: ["M17 15L17 8 15 8 15 15 8 15 8 17 15 17 15 24 17 24 17 17 24 17 24 15z"],
  menu: ["M4 6H28V8H4zM4 24H28V26H4zM4 12H28V14H4zM4 18H28V20H4z"],
  close: ["M24 9.4L22.6 8 16 14.6 9.4 8 8 9.4 14.6 16 8 22.6 9.4 24 16 17.4 22.6 24 24 22.6 17.4 16z"],
  trash: [
    "M12 12H14V24H12zM18 12H20V24H18z",
    "M4 6V8H6V28a2 2 0 002 2H24a2 2 0 002-2V8h2V6zM8 28V8H24V28z",
    "M12 2H20V4H12z",
  ],
  edit: [
    "M2 26H30V28H2zM25.4 9c.8-.8.8-2 0-2.8l-3.6-3.6c-.8-.8-2-.8-2.8 0l-15 15V24h6.4zm-5-5L24 7.6l-3 3L17.4 7zM6 22V18.4l10-10 3.6 3.6-10 10z",
  ],
  copy: [
    "M28 10v18H10V10H28m0-2H10a2 2 0 00-2 2V28a2 2 0 002 2H28a2 2 0 002-2V10a2 2 0 00-2-2z",
    "M4 18H2V4A2 2 0 014 2H18V4H4z",
  ],
  launch: [
    "M26 28H6a2.0027 2.0027 0 01-2-2V6A2.0027 2.0027 0 016 4H16V6H6V26H26V16h2V26A2.0027 2.0027 0 0126 28z",
    "M20 2L20 4 26.586 4 18 12.586 19.414 14 28 5.414 28 12 30 12 30 2 20 2z",
  ],
  search: ["M29 27.586l-7.552-7.552a11.018 11.018 0 10-1.414 1.414L27.586 29zM4 13a9 9 0 119 9A9.01 9.01 0 014 13z"],
  "arrow-left": ["M14 26L15.41 24.59 7.83 17 28 17 28 15 7.83 15 15.41 7.41 14 6 4 16 14 26z"],
  "chevron-down": ["M16 22L6 12 7.4 10.6 16 19.2 24.6 10.6 26 12z"],
  maximize: ["M28 4H4a2 2 0 00-2 2v20a2 2 0 002 2h24a2 2 0 002-2V6a2 2 0 00-2-2zm0 22H4V6h24z"],
  minimize: ["M2 14h28v4H2z"],
};

export function icon(name, size = 16, cls = "") {
  const paths = (ICONS[name] || []).map((d) => `<path d="${d}"></path>`).join("");
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">${paths}</svg>`;
}

if (window.hljs && !window.hljs.getLanguage("git")) {
  window.hljs.registerLanguage("git", (hljs) => ({
    name: "Git",
    case_insensitive: true,
    contains: [
      hljs.QUOTE_STRING_MODE,
      hljs.APOS_STRING_MODE,
      { scope: "comment", begin: /#/, end: /$/ },
      { scope: "built_in", match: /\bgit\b/ },
      {
        scope: "keyword",
        match: /\b(?:add|am|bisect|branch|bundle|checkout|cherry-pick|clean|clone|commit|diff|fetch|grep|init|log|merge|mv|pull|push|rebase|remote|reset|restore|revert|rm|show|stash|status|switch|tag|worktree)\b/,
      },
      { scope: "attr", match: /--?[a-z][\w-]*/ },
      { scope: "number", match: /\b\d+\b/ },
    ],
  }));
}

/** Convertit du Markdown en HTML nettoyé (marked + DOMPurify chargés dans index.html). */
function highlightCodeBlocks(html) {
  if (!window.hljs || !window.DOMPurify) return html;

  const template = document.createElement("template");
  template.innerHTML = html;
  const aliases = {
    shell: "bash",
    sh: "bash",
    zsh: "bash",
    ps: "powershell",
    ps1: "powershell",
    pwsh: "powershell",
  };

  template.content.querySelectorAll("pre code").forEach((code) => {
    const declared = [...code.classList]
      .find((name) => name.startsWith("language-"))
      ?.slice("language-".length)
      .toLowerCase();
    const language = aliases[declared] || declared;
    const source = code.textContent;
    const highlighted = language && window.hljs.getLanguage(language)
      ? window.hljs.highlight(source, { language, ignoreIllegals: true })
      : window.hljs.highlightAuto(source);

    code.innerHTML = window.DOMPurify.sanitize(highlighted.value);
    code.classList.add("hljs");
  });

  return template.innerHTML;
}

export function renderMarkdown(text) {
  if (!window.marked || !window.DOMPurify) {
    // Repli : texte brut si les bibliothèques n'ont pas pu se charger
    return `<p class="prose">${esc(text)}</p>`;
  }
  const html = window.marked.parse(text, { gfm: true, breaks: true });
  return highlightCodeBlocks(window.DOMPurify.sanitize(html));
}

export function renderMarkdownWithToc(text) {
  const template = document.createElement("template");
  template.innerHTML = renderMarkdown(text);

  const ids = new Set([...template.content.querySelectorAll("[id]")].map((element) => element.id));
  const toc = [...template.content.querySelectorAll("h1, h2, h3, h4, h5, h6")]
    .map((heading) => {
      const title = heading.textContent.trim();
      if (!title) return null;

      const slug = title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "section";
      let id = `answer-${slug}`;
      let suffix = 2;
      while (ids.has(id)) id = `answer-${slug}-${suffix++}`;
      ids.add(id);

      heading.id = id;
      heading.tabIndex = -1;
      return { id, title, level: Number(heading.tagName.slice(1)) };
    })
    .filter(Boolean);

  return { html: template.innerHTML, toc };
}

// Les liens d'une réponse s'ouvrent dans un nouvel onglet, en toute sécurité
if (window.DOMPurify) {
  window.DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}