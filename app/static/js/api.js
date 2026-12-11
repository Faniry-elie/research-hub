const BASE = "/api";

async function request(path, { method = "GET", body } = {}) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const response = await fetch(BASE + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `Erreur serveur (${response.status})`);
  return data;
}

export function toQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value != null) search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const api = {
  stats: () => request("/stats"),
  sources: {
    list: (params) => request(`/sources${toQuery(params)}`),
    create: (name, kind) => request("/sources", { method: "POST", body: { name, kind } }),
  },
  topics: {
    list: (params) => request(`/topics${toQuery(params)}`),
    create: (name) => request("/topics", { method: "POST", body: { name } }),
    update: (id, name) => request(`/topics/${id}`, { method: "PUT", body: { name } }),
    remove: (id) => request(`/topics/${id}`, { method: "DELETE" }),
  },
  entries: {
    list: (params) => request(`/entries${toQuery(params)}`),
    get: (id) => request(`/entries/${id}`),
    create: (body) => request("/entries", { method: "POST", body }),
    update: (id, body) => request(`/entries/${id}`, { method: "PUT", body }),
    remove: (id) => request(`/entries/${id}`, { method: "DELETE" }),
  },
};