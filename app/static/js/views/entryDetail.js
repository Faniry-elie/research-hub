import { api } from "../api.js";
import { kindTag } from "../components.js";
import { confirmModal, toast } from "../ui.js";
import { esc, fieldLabels, formatDate, icon, renderMarkdownWithToc, safeUrl, splitTags } from "../utils.js";

const buildTocTree = (items) => {
  const roots = [];
  const stack = [];

  items.forEach((item) => {
    const node = { ...item, children: [] };
    while (stack.length && item.level <= stack[stack.length - 1].level) {
      stack.pop();
    }
    if (stack.length) {
      stack[stack.length - 1].children.push(node);
    } else {
      roots.push(node);
    }
    stack.push(node);
  });

  return roots;
};

const renderTocItems = (items) =>
  `<ol class="markdown-toc__list">
    ${items
      .map((item) => {
        const hasChildren = item.children.length > 0;
        const childrenId = `toc-children-${item.id}`;
        return `<li class="markdown-toc__item markdown-toc__item--level-${item.level}">
          <div class="markdown-toc__row">
            ${
              hasChildren
                ? `<button class="markdown-toc__toggle" type="button"
                     data-toc-children-toggle
                     aria-controls="${esc(childrenId)}"
                     aria-expanded="true"
                     aria-label="Masquer les sous-titres de ${esc(item.title)}">
                     ${icon("chevron-down", 16)}
                   </button>`
                : `<span class="markdown-toc__toggle-spacer" aria-hidden="true"></span>`
            }
            <a href="#${esc(item.id)}" data-toc-target="${esc(item.id)}">${esc(item.title)}</a>
          </div>
          ${
            hasChildren
              ? `<div class="markdown-toc__children" id="${esc(childrenId)}" data-toc-children>
                   ${renderTocItems(item.children)}
                 </div>`
              : ""
          }
        </li>`;
      })
      .join("")}
  </ol>`;

export async function entryDetailView(root, ctx) {
  const id = Number(ctx.args[0]);
  const entry = await api.entries.get(id);
  if (ctx.isStale()) return;

  const labels = fieldLabels(entry.kind);
  const link = safeUrl(entry.url);
  const tags = splitTags(entry.tags);

  const section = (key, title, text, markdown = false) => {
    let content = `<p class="prose">${esc(text)}</p>`;
    if (!text) {
      content = `<p class="prose prose--empty">Rien n'a été enregistré ici.</p>`;
    } else if (markdown) {
      const rendered = renderMarkdownWithToc(text);
      const toc = rendered.toc.length
        ? `<nav class="markdown-toc" aria-label="Sommaire de la réponse">
             <div class="markdown-toc__header">
               <h3 class="markdown-toc__title">Sommaire</h3>
               <button class="markdown-toc__collapse" type="button"
                 data-toc-collapse
                 aria-controls="markdown-toc-list"
                 aria-expanded="true"
                 aria-label="Masquer le sommaire">
                 ${icon("chevron-down", 16, "markdown-toc__collapse-icon")}
               </button>
             </div>
             <div id="markdown-toc-list">${renderTocItems(buildTocTree(rendered.toc))}</div>
           </nav>`
        : "";
      content = `<div class="answer-content-layout">
        <div class="markdown">${rendered.html}</div>
        ${toc}
      </div>`;
    }

    return `
      <section class="detail-section detail-section--${key}">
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
        ${content}
      </section>`;
  };

  root.innerHTML = `
    <a class="back-link" href="#/entries">${icon("arrow-left")}<span>Toutes les entrées</span></a>

    <header class="page-header">
      <div class="page-header__main">
        <div class="entry-tags" style="margin-bottom:0.75rem">
          ${kindTag(entry.kind)}
          <span class="cds--tag cds--tag--gray">${esc(entry.source)}</span>
        </div>
        <h1 class="page-title">${esc(entry.title)}</h1>
      </div>
      <div class="page-actions">
        <button class="cds--btn cds--btn--primary" id="btn-export-pdf" type="button" ${entry.answer ? "" : "disabled"}>
          <span>Enregistrer en tant que PDF</span>
        </button>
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
        ${section("answer", labels.answer, entry.answer, true)}
      </div>

      <aside class="detail-meta" aria-label="Informations">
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

  root.querySelector("#btn-export-pdf").addEventListener("click", () => {
    const markdown = root.querySelector(".detail-section--answer .markdown");
    if (!markdown) {
      toast("Aucune réponse à exporter.", "error");
      return;
    }

    const printPage = document.createElement("main");
    printPage.className = "pdf-page";
    const tocContainer = document.createElement("div");
    tocContainer.className = "pdf-toc";
    const toc = root.querySelector(".detail-section--answer .markdown-toc");
    if (toc) {
      const tocClone = toc.cloneNode(true);
      tocClone.querySelectorAll("[hidden]").forEach((element) => {
        element.hidden = false;
      });
      tocClone.querySelectorAll("[data-toc-children-toggle]").forEach((button) => {
        button.setAttribute("aria-expanded", "true");
      });
      tocContainer.append(tocClone);
    }
    printPage.append(tocContainer, markdown.cloneNode(true));
    document.body.append(printPage);

    const previousTitle = document.title;
    const bodyWasDark = document.body.classList.contains("cds--g100");
    const highlightLight = document.getElementById("highlight-theme-light");
    const highlightDark = document.getElementById("highlight-theme-dark");
    const highlightLightWasDisabled = highlightLight.disabled;
    const highlightDarkWasDisabled = highlightDark.disabled;
    document.body.classList.add("pdf-export");
    document.body.classList.add("cds--g10");
    document.body.classList.remove("cds--g100");
    highlightLight.disabled = false;
    highlightDark.disabled = true;
    document.title = "Réponse - Research Hub";
    const cleanup = () => {
      window.removeEventListener("afterprint", cleanup);
      printPage.remove();
      document.body.classList.remove("pdf-export");
      document.body.classList.toggle("cds--g10", !bodyWasDark);
      document.body.classList.toggle("cds--g100", bodyWasDark);
      highlightLight.disabled = highlightLightWasDisabled;
      highlightDark.disabled = highlightDarkWasDisabled;
      document.title = previousTitle;
    };
    window.addEventListener("afterprint", cleanup, { once: true });

    try {
      window.print();
    } catch (error) {
      cleanup();
      toast(`Impossible de lancer l’impression : ${error.message}`, "error");
    }
  });

  root.querySelectorAll("[data-toc-target]").forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const heading = document.getElementById(link.dataset.tocTarget);
      if (!heading || !root.contains(heading)) return;
      heading.scrollIntoView({ behavior: "smooth", block: "start" });
      heading.focus({ preventScroll: true });
    })
  );

  const tocLayout = root.querySelector(".answer-content-layout");
  const tocCollapse = root.querySelector("[data-toc-collapse]");
  if (tocLayout && tocCollapse) {
    const tocTitle = tocLayout.querySelector(".markdown-toc__title");
    const tocList = tocLayout.querySelector("#markdown-toc-list");
    tocCollapse.addEventListener("click", () => {
      const collapsed = !tocLayout.classList.contains("answer-content-layout--toc-collapsed");
      tocLayout.classList.toggle("answer-content-layout--toc-collapsed", collapsed);
      tocCollapse.setAttribute("aria-expanded", String(!collapsed));
      tocCollapse.setAttribute("aria-label", collapsed ? "Afficher le sommaire" : "Masquer le sommaire");
      tocTitle.hidden = collapsed;
      tocList.hidden = collapsed;
    });
  }

  root.querySelectorAll("[data-toc-children-toggle]").forEach((button) =>
    button.addEventListener("click", () => {
      const children = document.getElementById(button.getAttribute("aria-controls"));
      if (!children) return;

      const expanded = button.getAttribute("aria-expanded") === "true";
      children.hidden = expanded;
      button.setAttribute("aria-expanded", String(!expanded));
      button.setAttribute(
        "aria-label",
        `${expanded ? "Afficher" : "Masquer"} les sous-titres de ${button.closest(".markdown-toc__item").querySelector(":scope > .markdown-toc__row > a").textContent}`
      );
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