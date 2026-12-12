import { api } from "../api.js";
import { inlineError, option, selectField } from "../components.js";
import { openModal, toast } from "../ui.js";
import { esc, fieldLabels, icon, renderMarkdown } from "../utils.js";

const SUGGESTIONS = {
  ai: ["ChatGPT", "Claude", "Gemini", "Copilot", "Perplexity", "DeepSeek", "Le Chat (Mistral)", "Grok"],
  web: ["Google", "Bing", "DuckDuckGo", "YouTube", "Stack Overflow", "Reddit", "Wikipédia", "Documentation officielle"],
};

const MARKDOWN_TOOLS = [
  ["bold", "<strong>B</strong>", "Mettre en gras"],
  ["italic", "<em>I</em>", "Mettre en italique"],
  ["h2", "H2", "Insérer un titre de niveau 2"],
  ["h3", "H3", "Insérer un titre de niveau 3"],
  ["ul", "Liste", "Insérer une liste à puces"],
  ["ol", "Num.", "Insérer une liste numérotée"],
  ["quote", "Citation", "Insérer une citation"],
  ["code", "`</>`", "Insérer du code"],
  ["code-block", "Bloc", "Insérer un bloc de code"],
  ["link", "Lien", "Insérer un lien"],
];

const radio = (value, text, selected) => `
  <div class="cds--radio-button-wrapper">
    <input id="kind-${value}" class="cds--radio-button" type="radio" name="kind" value="${value}" ${selected ? "checked" : ""}>
    <label for="kind-${value}" class="cds--radio-button__label">
      <span class="cds--radio-button__appearance"></span>
      <span class="cds--radio-button__label-text">${text}</span>
    </label>
  </div>`;

const textField = (name, label, value, extra = "") => `
  <div class="cds--form-item">
    <label class="cds--label" for="f-${name}" data-label="${name}">${label}</label>
    <div class="cds--text-input__field-wrapper" data-wrap="${name}">
      <input id="f-${name}" name="${name}" class="cds--text-input" type="text" value="${esc(value)}" ${extra}>
    </div>
    <div class="field-error" data-error="${name}" hidden></div>
  </div>`;

const areaField = (name, label, value) => `
  <div class="cds--form-item">
    <label class="cds--label" for="f-${name}" data-label="${name}">${label}</label>
    <div class="cds--text-area__wrapper">
      <textarea id="f-${name}" name="${name}" class="cds--text-area cds--text-area--v2" rows="7">${esc(value)}</textarea>
    </div>
  </div>`;

const markdownField = (label, value) => `
  <div class="cds--form-item markdown-editor-field">
    <label class="cds--label" for="f-answer" data-label="answer">${label}</label>
    <div class="markdown-editor">
      <div class="markdown-editor__toolbar" role="toolbar" aria-label="Outils Markdown">
        ${MARKDOWN_TOOLS.map(([action, content, title]) => `
          <button class="markdown-editor__tool" type="button" data-markdown-action="${action}"
                  aria-label="${title}" title="${title}">${content}</button>`).join("")}
      </div>
      <div class="markdown-editor__workspace">
        <div class="markdown-editor__source">
          <textarea id="f-answer" name="answer" class="cds--text-area cds--text-area--v2"
                    rows="14" spellcheck="true" aria-describedby="answer-markdown-help">${esc(value)}</textarea>
        </div>
        <div class="markdown-editor__preview" aria-label="Aperçu de la réponse">
          <div class="markdown-editor__preview-label">Aperçu en direct</div>
          <div class="markdown markdown-editor__preview-content" id="answer-markdown-preview"></div>
        </div>
      </div>
    </div>
    <div class="field-hint" id="answer-markdown-help">Markdown pris en charge · Les modifications sont prévisualisées en direct.</div>
  </div>`;

function applyMarkdownAction(textarea, action) {
  const value = textarea.value;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = value.slice(start, end);
  const wrap = (before, after = before, placeholder = "texte") => {
    const content = selected || placeholder;
    textarea.setRangeText(`${before}${content}${after}`, start, end, "end");
    textarea.setSelectionRange(start + before.length, start + before.length + content.length);
  };
  const prefixLines = (prefix) => {
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    let lineEnd = value.indexOf("\n", end);
    if (lineEnd === -1) lineEnd = value.length;
    if (end > lineStart && value[end - 1] === "\n") lineEnd = end - 1;
    const lines = value.slice(lineStart, lineEnd).split("\n");
    const replacement = lines.map((line, index) =>
      `${typeof prefix === "function" ? prefix(index) : prefix}${line}`
    ).join("\n");
    textarea.setRangeText(replacement, lineStart, lineEnd, selected ? "select" : "end");
  };

  switch (action) {
    case "bold": wrap("**", "**", "texte en gras"); break;
    case "italic": wrap("*", "*", "texte en italique"); break;
    case "h2": prefixLines("## "); break;
    case "h3": prefixLines("### "); break;
    case "ul": prefixLines("- "); break;
    case "ol": prefixLines((index) => `${index + 1}. `); break;
    case "quote": prefixLines("> "); break;
    case "code": wrap("`", "`", "code"); break;
    case "code-block": wrap("```\n", "\n```", "code"); break;
    case "link": {
      const label = selected || "texte du lien";
      textarea.setRangeText(`[${label}](https://)`, start, end, "end");
      const urlStart = start + label.length + 3;
      textarea.setSelectionRange(urlStart, urlStart + "https://".length);
      break;
    }
    default: return;
  }
  textarea.focus();
}

export async function openEntryFormModal({ id = null, defaults = {}, onSaved } = {}) {
  const [topics, existing] = await Promise.all([
    api.topics.list(),
    id ? api.entries.get(id) : Promise.resolve(null),
  ]);
  const entry = existing || {
    kind: defaults.kind === "web" ? "web" : "ai",
    source: "", title: "", question: "", answer: "", url: "", tags: "",
    topic_id: defaults.topic_id || "",
  };
  let sources = [];
  try {
    sources = await api.sources.list({ kind: entry.kind });
  } catch (err) {
    toast(err.message, "error");
  }
  const recentTopics = [...topics].sort((a, b) =>
    Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id
  );
  const labels = fieldLabels(entry.kind);

  const saved = await openModal({
    title: id ? "Modifier l'entrée" : "Nouvelle entrée",
    confirmLabel: id ? "Enregistrer" : "Créer l'entrée",
    size: "lg",
    body: `
      <div id="entry-form-error"></div>
      <form class="form-card" id="entry-form" novalidate>
        <div class="form-grid">
          <div class="span-2">
            <fieldset class="cds--fieldset">
              <legend class="cds--label">Type</legend>
              <div class="cds--radio-button-group">
                ${radio("ai", "Chat avec une IA", entry.kind === "ai")}
                ${radio("web", "Recherche web", entry.kind === "web")}
              </div>
            </fieldset>
          </div>
          <div class="span-2">${textField("title", "Titre *", entry.title, 'maxlength="255" placeholder="Ex. : Différence entre SDN et NFV"')}</div>
          <div>
            ${textField("source", "Source *", entry.source, 'maxlength="80" list="source-list" autocomplete="off"')}
            <datalist id="source-list"></datalist>
            <button class="cds--btn cds--btn--ghost cds--btn--sm source-add-button" type="button" id="btn-add-source">
              <span>Ajouter une source</span>${icon("add", 16, "cds--btn__icon")}
            </button>
            <div class="source-add-form" id="source-add-form" hidden>
              <label class="cds--label" for="new-source-name">Nom de la nouvelle source</label>
              <input id="new-source-name" class="cds--text-input" type="text" maxlength="80" placeholder="Ex. : GitHub Copilot">
              <div class="field-error" id="source-add-error" hidden></div>
              <div class="source-add-actions">
                <button class="cds--btn cds--btn--secondary cds--btn--sm" type="button" id="btn-cancel-source">Annuler</button>
                <button class="cds--btn cds--btn--primary cds--btn--sm" type="button" id="btn-save-source">Ajouter</button>
              </div>
            </div>
          </div>
          <div>
            ${selectField(
              "f-topic", "Sujet",
              option("", "Aucun sujet", entry.topic_id) +
                recentTopics.map((topic) => option(topic.id, topic.name, entry.topic_id)).join("") +
                option("__new__", "+ Nouveau sujet…", "")
            )}
            <div id="new-topic" hidden style="margin-top:0.5rem">
              ${textField("topic_name", "Nom du nouveau sujet", "", 'maxlength="120"')}
            </div>
          </div>
          <div class="span-2">${areaField("question", labels.question, entry.question)}</div>
          <div class="span-2">${markdownField(labels.answer, entry.answer)}</div>
          <div>${textField("url", labels.url, entry.url, 'type="url" maxlength="500" placeholder="https://…"')}</div>
          <div>
            ${textField("tags", "Tags", entry.tags, 'maxlength="255" placeholder="réseau, sdn, cours"')}
            <div class="field-hint">Séparez les tags par des virgules.</div>
          </div>
        </div>
      </form>`,
    onOpen: (modal) => {
      const form = modal.querySelector("#entry-form");
      const $ = (selector) => form.querySelector(selector);
      const kindValue = () => form.querySelector('input[name="kind"]:checked').value;
      let sourceRequestId = 0;
      const refreshSuggestions = () => {
        const merged = [...new Set([...SUGGESTIONS[kindValue()], ...sources])];
        $("#source-list").innerHTML = merged.map((source) => `<option value="${esc(source)}"></option>`).join("");
      };
      const refreshSources = async () => {
        const requestId = ++sourceRequestId;
        const kind = kindValue();
        try {
          const nextSources = await api.sources.list({ kind });
          if (requestId !== sourceRequestId) return;
          sources = nextSources;
          refreshSuggestions();
        } catch (err) {
          toast(err.message, "error");
        }
      };
      const refreshLabels = () => {
        const labelsForKind = fieldLabels(kindValue());
        $('[data-label="question"]').textContent = labelsForKind.question;
        $('[data-label="answer"]').textContent = labelsForKind.answer;
        $('[data-label="url"]').textContent = labelsForKind.url;
      };

      const answer = $("#f-answer");
      const answerPreview = $("#answer-markdown-preview");
      const markdownToolbar = form.querySelector(".markdown-editor__toolbar");
      const refreshAnswerPreview = () => {
        answerPreview.innerHTML = answer.value.trim()
          ? renderMarkdown(answer.value)
          : `<p class="markdown-editor__empty">L’aperçu de votre réponse apparaîtra ici.</p>`;
      };
      markdownToolbar.addEventListener("mousedown", (event) => {
        if (event.target.closest("[data-markdown-action]")) event.preventDefault();
      });
      markdownToolbar.addEventListener("click", (event) => {
        const button = event.target.closest("[data-markdown-action]");
        if (!button) return;
        applyMarkdownAction(answer, button.dataset.markdownAction);
        refreshAnswerPreview();
      });
      answer.addEventListener("input", refreshAnswerPreview);
      answer.addEventListener("keydown", (event) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        const action = { b: "bold", i: "italic", k: "code" }[event.key.toLowerCase()];
        if (!action) return;
        event.preventDefault();
        applyMarkdownAction(answer, action);
        refreshAnswerPreview();
      });
      refreshAnswerPreview();

      form.querySelectorAll('input[name="kind"]').forEach((radioInput) =>
        radioInput.addEventListener("change", () => {
          refreshSources();
          refreshLabels();
        })
      );
      $("#f-topic").addEventListener("change", (event) => {
        const isNew = event.target.value === "__new__";
        $("#new-topic").hidden = !isNew;
        if (isNew) $("#f-topic_name").focus();
      });
      const sourceAddForm = $("#source-add-form");
      const sourceName = $("#new-source-name");
      const sourceError = $("#source-add-error");
      const showSourceForm = (visible) => {
        sourceAddForm.hidden = !visible;
        sourceError.hidden = true;
        sourceError.textContent = "";
        if (visible) sourceName.focus();
      };
      $("#btn-add-source").addEventListener("click", () => showSourceForm(true));
      $("#btn-cancel-source").addEventListener("click", () => showSourceForm(false));
      sourceName.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          $("#btn-save-source").click();
        }
      });
      $("#btn-save-source").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const name = sourceName.value.trim();
        if (!name) {
          sourceError.textContent = "Saisissez le nom de la source.";
          sourceError.hidden = false;
          sourceName.focus();
          return;
        }

        button.disabled = true;
        try {
          await api.sources.create(name, kindValue());
          sources = [...new Set([...sources, name])];
          refreshSuggestions();
          $("#f-source").value = name;
          sourceName.value = "";
          showSourceForm(false);
          toast("Source ajoutée.");
        } catch (err) {
          sourceError.textContent = err.message;
          sourceError.hidden = false;
        } finally {
          button.disabled = false;
        }
      });
      $("#f-url").setAttribute("type", "url");
      refreshSuggestions();
    },
    onConfirm: async (modal) => {
      const form = modal.querySelector("#entry-form");
      const $ = (selector) => form.querySelector(selector);
      const kind = form.querySelector('input[name="kind"]:checked').value;
      const topicValue = $("#f-topic").value;
      const body = {
        kind,
        title: $("#f-title").value.trim(),
        source: $("#f-source").value.trim(),
        question: $("#f-question").value,
        answer: $("#f-answer").value,
        url: $("#f-url").value.trim(),
        tags: $("#f-tags").value,
        topic_id: topicValue === "__new__" ? "" : topicValue,
        topic_name: topicValue === "__new__" ? $("#f-topic_name").value.trim() : "",
      };

      const setError = (name, message) => {
        const wrap = $(`[data-wrap="${name}"]`);
        const input = $(`#f-${name}`);
        const box = $(`[data-error="${name}"]`);
        box.hidden = !message;
        box.textContent = message || "";
        input.classList.toggle("cds--text-input--invalid", Boolean(message));
        if (message) wrap.setAttribute("data-invalid", "true");
        else wrap.removeAttribute("data-invalid");
      };

      setError("title", body.title ? "" : "Le titre est obligatoire.");
      setError("source", body.source ? "" : "La source est obligatoire.");
      setError("topic_name", topicValue === "__new__" && !body.topic_name ? "Saisissez un nom de sujet." : "");
      if (form.querySelector("[data-invalid]")) {
        form.querySelector("[data-invalid] input").focus();
        return undefined;
      }

      modal.querySelector("#entry-form-error").innerHTML = "";
      try {
        const result = id ? await api.entries.update(id, body) : await api.entries.create(body);
        toast(id ? "Entrée mise à jour." : "Entrée créée.");
        await onSaved?.(result);
        return result;
      } catch (err) {
        modal.querySelector("#entry-form-error").innerHTML = inlineError(err.message);
        return undefined;
      }
    },
  });

  if (!saved) return null;
  return saved;
}
