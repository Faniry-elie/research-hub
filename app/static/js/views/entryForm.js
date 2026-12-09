import { api } from "../api.js";
import { inlineError, option, selectField } from "../components.js";
import { esc, fieldLabels } from "../utils.js";
import { toast } from "../ui.js";

const SUGGESTIONS = {
  ai: ["ChatGPT", "Claude", "Gemini", "Copilot", "Perplexity", "DeepSeek", "Le Chat (Mistral)", "Grok"],
  web: ["Google", "Bing", "DuckDuckGo", "YouTube", "Stack Overflow", "Reddit", "Wikipédia", "Documentation officielle"],
};

export async function entryFormView(root, ctx) {
  const id = ctx.args[0] ? Number(ctx.args[0]) : null;
  const [topics, sources, existing] = await Promise.all([
    api.topics.list(),
    api.sources(),
    id ? api.entries.get(id) : Promise.resolve(null),
  ]);
  if (ctx.isStale()) return;

  const entry = existing || {
    kind: ctx.params.kind === "web" ? "web" : "ai",
    source: "", title: "", question: "", answer: "", url: "", tags: "",
    topic_id: ctx.params.topic_id || "",
  };
  const recentTopics = [...topics].sort((a, b) =>
    Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id
  );
  const labels = fieldLabels(entry.kind);

  const radio = (value, text) => `
    <div class="cds--radio-button-wrapper">
      <input id="kind-${value}" class="cds--radio-button" type="radio" name="kind" value="${value}" ${entry.kind === value ? "checked" : ""}>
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

  root.innerHTML = `
    <a class="back-link" href="${id ? `#/entries/${id}` : "#/entries"}">← Retour</a>
    <header class="page-header">
      <div class="page-header__main">
        <h1 class="page-title">${id ? "Modifier l'entrée" : "Nouvelle entrée"}</h1>
        <p class="page-subtitle">Notez où vous avez cherché et ce que vous avez obtenu.</p>
      </div>
    </header>

    <div id="form-error"></div>

    <form class="form-card" id="entry-form" novalidate>
      <div class="form-grid">
        <div class="span-2">
          <fieldset class="cds--fieldset">
            <legend class="cds--label">Type</legend>
            <div class="cds--radio-button-group">
              ${radio("ai", "Chat avec une IA")}
              ${radio("web", "Recherche web")}
            </div>
          </fieldset>
        </div>

        <div class="span-2">${textField("title", "Titre *", entry.title, 'maxlength="255" placeholder="Ex. : Différence entre SDN et NFV"')}</div>

        <div>
          ${textField("source", "Source *", entry.source, 'maxlength="80" list="source-list" autocomplete="off"')}
          <datalist id="source-list"></datalist>
        </div>

        <div>
          ${selectField(
            "f-topic", "Sujet",
            option("", "Aucun sujet", entry.topic_id) +
              recentTopics.map((t) => option(t.id, t.name, entry.topic_id)).join("") +
              option("__new__", "+ Nouveau sujet…", "")
          )}
          <div id="new-topic" hidden style="margin-top:0.5rem">
            ${textField("topic_name", "Nom du nouveau sujet", "", 'maxlength="120"')}
          </div>
        </div>

        <div class="span-2">${areaField("question", labels.question, entry.question)}</div>
        <div class="span-2">${areaField("answer", labels.answer, entry.answer)}</div>

        <div>${textField("url", labels.url, entry.url, 'type="url" maxlength="500" placeholder="https://…"')}</div>
        <div>
          ${textField("tags", "Tags", entry.tags, 'maxlength="255" placeholder="réseau, sdn, cours"')}
          <div class="field-hint">Séparez les tags par des virgules.</div>
        </div>
      </div>

      <div class="form-actions">
        <button class="cds--btn cds--btn--primary" type="submit" id="submit-btn">${id ? "Enregistrer" : "Créer l'entrée"}</button>
        <a class="cds--btn cds--btn--secondary" href="${id ? `#/entries/${id}` : "#/entries"}">Annuler</a>
      </div>
    </form>`;

  const form = root.querySelector("#entry-form");
  const $ = (selector) => form.querySelector(selector);

  // Le champ URL est dans un wrapper qui ne doit pas avoir type=text forcé
  $("#f-url").setAttribute("type", "url");

  const kindValue = () => form.querySelector('input[name="kind"]:checked').value;

  function refreshSuggestions() {
    const merged = [...new Set([...SUGGESTIONS[kindValue()], ...sources])];
    $("#source-list").innerHTML = merged.map((s) => `<option value="${esc(s)}"></option>`).join("");
  }

  function refreshLabels() {
    const l = fieldLabels(kindValue());
    $('[data-label="question"]').textContent = l.question;
    $('[data-label="answer"]').textContent = l.answer;
    $('[data-label="url"]').textContent = l.url;
  }

  form.querySelectorAll('input[name="kind"]').forEach((r) =>
    r.addEventListener("change", () => { refreshSuggestions(); refreshLabels(); })
  );
  refreshSuggestions();

  $("#f-topic").addEventListener("change", (event) => {
    const isNew = event.target.value === "__new__";
    $("#new-topic").hidden = !isNew;
    if (isNew) $("#f-topic_name").focus();
  });

  function setError(name, message) {
    const wrap = $(`[data-wrap="${name}"]`);
    const input = $(`#f-${name}`);
    const box = $(`[data-error="${name}"]`);
    box.hidden = !message;
    box.textContent = message || "";
    input.classList.toggle("cds--text-input--invalid", Boolean(message));
    if (message) wrap.setAttribute("data-invalid", "true");
    else wrap.removeAttribute("data-invalid");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    $("#f-topic").value === "__new__"; // lecture explicite
    const topicValue = $("#f-topic").value;
    const body = {
      kind: kindValue(),
      title: $("#f-title").value.trim(),
      source: $("#f-source").value.trim(),
      question: $("#f-question").value,
      answer: $("#f-answer").value,
      url: $("#f-url").value.trim(),
      tags: $("#f-tags").value,
      topic_id: topicValue === "__new__" ? "" : topicValue,
      topic_name: topicValue === "__new__" ? $("#f-topic_name").value.trim() : "",
    };

    setError("title", body.title ? "" : "Le titre est obligatoire.");
    setError("source", body.source ? "" : "La source est obligatoire.");
    setError("topic_name", topicValue === "__new__" && !body.topic_name ? "Saisissez un nom de sujet." : "");
    if (form.querySelector("[data-invalid]")) {
      form.querySelector("[data-invalid] input").focus();
      return;
    }

    const button = $("#submit-btn");
    button.disabled = true;
    root.querySelector("#form-error").innerHTML = "";
    try {
      const saved = id ? await api.entries.update(id, body) : await api.entries.create(body);
      toast(id ? "Entrée mise à jour." : "Entrée créée.");
      location.hash = `#/entries/${saved.id}`;
    } catch (err) {
      root.querySelector("#form-error").innerHTML = inlineError(err.message);
      window.scrollTo({ top: 0, behavior: "smooth" });
      button.disabled = false;
    }
  });
}