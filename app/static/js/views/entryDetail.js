import { api } from "../api.js";
import { kindTag } from "../components.js";
import { openModal, toast } from "../ui.js";
import { copyText, esc, fieldLabels, formatDate, icon, renderMarkdownWithToc, safeUrl, splitTags } from "../utils.js";
import { openEntryFormModal } from "./entryForm.js";

const buildTocTree = (items) => {
  const roots = [];
  const stack = [];
  items.forEach((item) => {
    const node = { ...item, children: [] };
    while (stack.length && item.level <= stack[stack.length - 1].level) stack.pop();
    if (stack.length) stack[stack.length - 1].children.push(node);
    else roots.push(node);
    stack.push(node);
  });
  return roots;
};

const renderTocItems = (items) => `
  <ol class="markdown-toc__list">
    ${items.map((item) => {
      const hasChildren = item.children.length > 0;
      const childrenId = `toc-children-${item.id}`;
      return `<li class="markdown-toc__item markdown-toc__item--level-${item.level}">
        <div class="markdown-toc__row">
          ${hasChildren
            ? `<button class="markdown-toc__toggle" type="button" data-toc-children-toggle
                 aria-controls="${esc(childrenId)}" aria-expanded="true"
                 aria-label="Masquer les sous-titres de ${esc(item.title)}">${icon("chevron-down", 16)}</button>`
            : `<span class="markdown-toc__toggle-spacer" aria-hidden="true"></span>`}
          <a href="#${esc(item.id)}" data-toc-target="${esc(item.id)}">${esc(item.title)}</a>
        </div>
        ${hasChildren ? `<div class="markdown-toc__children" id="${esc(childrenId)}" data-toc-children>${renderTocItems(item.children)}</div>` : ""}
      </li>`;
    }).join("")}
  </ol>`;

const renderSection = (key, title, text, markdown = false) => {
  let content = text
    ? `<p class="prose">${esc(text)}</p>`
    : `<p class="prose prose--empty">Rien n'a été enregistré ici.</p>`;
  if (text && markdown) {
    const rendered = renderMarkdownWithToc(text);
    const toc = rendered.toc.length
      ? `<nav class="markdown-toc" aria-label="Sommaire de la réponse">
           <div class="markdown-toc__header">
             <h3 class="markdown-toc__title">Sommaire</h3>
             <button class="markdown-toc__collapse" type="button" data-toc-collapse
               aria-controls="markdown-toc-list" aria-expanded="true" aria-label="Masquer le sommaire">
               ${icon("chevron-down", 16, "markdown-toc__collapse-icon")}
             </button>
           </div>
           <div id="markdown-toc-list">${renderTocItems(buildTocTree(rendered.toc))}</div>
         </nav>`
      : "";
    content = `<div class="answer-content-layout"><div class="markdown">${rendered.html}</div>${toc}</div>`;
  }
  return `
    <section class="detail-section detail-section--${key}">
      <div class="detail-section__head">
        <h2 class="detail-section__title">${esc(title)}</h2>
        ${text ? `<button class="cds--btn cds--btn--ghost cds--btn--sm" type="button" data-copy="${key}">
          <span>Copier</span>${icon("copy", 16, "cds--btn__icon")}
        </button>` : ""}
      </div>
      ${content}
    </section>`;
};

export async function openEntryDetailModal(id, { onChanged } = {}) {
  const entry = await api.entries.get(id);
  const labels = fieldLabels(entry.kind);
  const link = safeUrl(entry.url);
  const tags = splitTags(entry.tags);

  const action = await openModal({
    title: "Détail de l'entrée",
    confirmLabel: "Modifier",
    size: "lg",
    expandable: true,
    body: `
      <div class="modal-detail-head">
        <div>
          <div class="entry-tags">${kindTag(entry.kind)}<span class="cds--tag cds--tag--gray">${esc(entry.source)}</span></div>
          <h2 class="modal-detail-title">${esc(entry.title)}</h2>
        </div>
        <div class="modal-detail-actions">
          <button class="cds--btn cds--btn--tertiary cds--btn--sm" type="button" id="btn-export-pdf" ${entry.answer ? "" : "disabled"}>
            Enregistrer en PDF
          </button>
          <button class="cds--btn cds--btn--danger--tertiary cds--btn--sm" type="button" id="btn-delete-entry">Supprimer</button>
        </div>
      </div>
      <div class="inline-delete-confirm" id="delete-confirm" hidden>
        <p>Supprimer définitivement « ${esc(entry.title)} » ?</p>
        <div>
          <button class="cds--btn cds--btn--secondary cds--btn--sm" type="button" data-cancel-delete>Annuler</button>
          <button class="cds--btn cds--btn--danger cds--btn--sm" type="button" data-confirm-delete>Supprimer</button>
        </div>
      </div>
      <div class="modal-detail-layout">
        <div class="detail-main">
          ${renderSection("question", labels.question, entry.question)}
          ${renderSection("answer", labels.answer, entry.answer, true)}
        </div>
        <aside class="detail-meta" aria-label="Informations">
          <dl class="meta-list">
            <div><dt>Source</dt><dd>${esc(entry.source)}</dd></div>
            <div><dt>Sujet</dt><dd>${esc(entry.topic_name || "Aucun")}</dd></div>
            ${link ? `<div><dt>${esc(labels.url)}</dt><dd><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Ouvrir le lien ${icon("launch", 16)}</a></dd></div>` : ""}
            ${tags.length ? `<div><dt>Tags</dt><dd>${tags.map((tag) => `<span class="cds--tag cds--tag--cool-gray">${esc(tag)}</span>`).join("")}</dd></div>` : ""}
            <div><dt>Créée le</dt><dd>${formatDate(entry.created_at, true)}</dd></div>
            <div><dt>Modifiée le</dt><dd>${formatDate(entry.updated_at, true)}</dd></div>
          </dl>
        </aside>
      </div>
      <div class="reading-progress" role="progressbar" aria-label="Progression de lecture de la réponse"
           aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <span class="reading-progress__fill"></span>
      </div>
      <div class="toc-floating-controls">
        <button class="toc-floating-toggle" type="button" data-toc-floating-toggle
                aria-controls="markdown-toc-list" aria-expanded="true" aria-label="Masquer le sommaire">
          ${icon("chevron-down", 18)}
        </button>
      </div>`,
    onOpen: (modal) => {
      const content = modal.querySelector(".cds--modal-content");
      const answer = modal.querySelector(".detail-section--answer");
      const progress = modal.querySelector(".reading-progress");
      const progressFill = progress.querySelector(".reading-progress__fill");
      const updateReadingProgress = () => {
        const contentRect = content.getBoundingClientRect();
        const answerRect = answer.getBoundingClientRect();
        const answerTop = answerRect.top - contentRect.top + content.scrollTop;
        const readableHeight = answerRect.height - content.clientHeight;
        const position = readableHeight > 0
          ? (content.scrollTop - answerTop) / readableHeight
          : (content.scrollTop >= answerTop ? 1 : 0);
        const percent = Math.round(Math.min(Math.max(position, 0), 1) * 100);
        progressFill.style.transform = `scaleX(${percent / 100})`;
        progress.setAttribute("aria-valuenow", String(percent));
      };
      const onResize = () => {
        if (!modal.isConnected) {
          window.removeEventListener("resize", onResize);
          return;
        }
        updateReadingProgress();
      };
      content.addEventListener("scroll", updateReadingProgress, { passive: true });
      window.addEventListener("resize", onResize);
      modal.querySelector("[data-expand]").addEventListener("click", () =>
        requestAnimationFrame(updateReadingProgress)
      );
      updateReadingProgress();

      modal.querySelectorAll("[data-copy]").forEach((button) =>
        button.addEventListener("click", async () => {
          try {
            await copyText(entry[button.dataset.copy] || "");
            toast("Copié dans le presse-papiers.");
          } catch {
            toast("Impossible de copier automatiquement.", "error");
          }
        })
      );

      modal.querySelectorAll("[data-toc-target]").forEach((linkElement) =>
        linkElement.addEventListener("click", (event) => {
          event.preventDefault();
          const heading = modal.querySelector(`#${CSS.escape(linkElement.dataset.tocTarget)}`);
          if (!heading) return;
          heading.scrollIntoView({ behavior: "smooth", block: "start" });
          heading.focus({ preventScroll: true });
        })
      );

      const tocLayout = modal.querySelector(".answer-content-layout");
      const tocCollapse = modal.querySelector("[data-toc-collapse]");
      const tocFloatingToggle = modal.querySelector("[data-toc-floating-toggle]");
      tocFloatingToggle.hidden = !tocLayout || !tocCollapse;
      if (tocLayout && tocCollapse) {
        const tocTitle = tocLayout.querySelector(".markdown-toc__title");
        const tocList = tocLayout.querySelector("#markdown-toc-list");
        const toggleToc = () => {
          const collapsed = !tocLayout.classList.contains("answer-content-layout--toc-collapsed");
          tocLayout.classList.toggle("answer-content-layout--toc-collapsed", collapsed);
          tocCollapse.setAttribute("aria-expanded", String(!collapsed));
          tocCollapse.setAttribute("aria-label", collapsed ? "Afficher le sommaire" : "Masquer le sommaire");
          tocFloatingToggle.setAttribute("aria-expanded", String(!collapsed));
          tocFloatingToggle.setAttribute("aria-label", collapsed ? "Afficher le sommaire" : "Masquer le sommaire");
          tocFloatingToggle.classList.toggle("is-collapsed", collapsed);
          tocTitle.hidden = collapsed;
          tocList.hidden = collapsed;
        };
        tocCollapse.addEventListener("click", toggleToc);
        tocFloatingToggle.addEventListener("click", toggleToc);
      }

      modal.querySelectorAll("[data-toc-children-toggle]").forEach((button) =>
        button.addEventListener("click", () => {
          const children = modal.querySelector(`#${CSS.escape(button.getAttribute("aria-controls"))}`);
          if (!children) return;
          const expanded = button.getAttribute("aria-expanded") === "true";
          children.hidden = expanded;
          button.setAttribute("aria-expanded", String(!expanded));
        })
      );

      modal.querySelector("#btn-delete-entry").addEventListener("click", () => {
        modal.querySelector("#delete-confirm").hidden = false;
      });
      modal.querySelector("[data-cancel-delete]").addEventListener("click", () => {
        modal.querySelector("#delete-confirm").hidden = true;
      });
      modal.querySelector("[data-confirm-delete]").addEventListener("click", async (event) => {
        event.currentTarget.disabled = true;
        try {
          await api.entries.remove(id);
          toast("Entrée supprimée.");
          modal.querySelector(".cds--modal-close").click();
          await onChanged?.();
        } catch (err) {
          toast(err.message, "error");
          event.currentTarget.disabled = false;
        }
      });

      modal.querySelector("#btn-export-pdf").addEventListener("click", () => {
        const answerLayout = modal.querySelector(".detail-section--answer .answer-content-layout");
        if (!answerLayout) return;
        const printPage = document.createElement("main");
        printPage.className = "pdf-page";
        const heading = document.createElement("h1");
        heading.className = "pdf-page__title";
        heading.textContent = entry.title;
        printPage.append(heading, answerLayout.cloneNode(true));
        document.body.append(printPage);
        const previousTitle = document.title;
        document.body.classList.add("pdf-export");
        document.title = "Réponse - Research Hub";
        const cleanup = () => {
          window.removeEventListener("afterprint", cleanup);
          printPage.remove();
          document.body.classList.remove("pdf-export");
          document.title = previousTitle;
        };
        window.addEventListener("afterprint", cleanup, { once: true });
        window.print();
      });
    },
    onConfirm: () => "edit",
  });

  if (action === "edit") {
    await openEntryFormModal({ id, onSaved: onChanged });
  }
}
