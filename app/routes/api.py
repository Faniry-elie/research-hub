from datetime import date, datetime

from flask import Blueprint, current_app, jsonify, request
from pymysql.err import IntegrityError
from werkzeug.exceptions import HTTPException

from ..db import execute, query

api = Blueprint("api", __name__)

LIST_COLUMNS = """
    e.id, e.topic_id, e.kind, e.source, e.title,
    LEFT(e.question, 240) AS question_preview,
    LEFT(e.answer, 240) AS answer_preview,
    e.url, e.tags, e.created_at, e.updated_at,
    t.name AS topic_name
"""
FROM_JOIN = "FROM entries e LEFT JOIN topics t ON t.id = e.topic_id"


# ---------- Utilitaires ----------
def clean(row):
    if row is None:
        return None
    return {
        key: (value.isoformat() if isinstance(value, (datetime, date)) else value)
        for key, value in row.items()
    }


def error(message, status=400):
    return jsonify({"error": message}), status


def like(term):
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def normalize_tags(raw):
    seen, result = set(), []
    for tag in (raw or "").split(","):
        tag = tag.strip()
        if tag and tag.lower() not in seen:
            seen.add(tag.lower())
            result.append(tag)
    return ", ".join(result)[:255] or None


def resolve_topic(data):
    """Retourne l'id du sujet (le crée si 'topic_name' est fourni)."""
    topic_name = (data.get("topic_name") or "").strip()
    if topic_name:
        existing = query("SELECT id FROM topics WHERE name = %s", (topic_name,), one=True)
        if existing:
            return existing["id"]
        return execute("INSERT INTO topics (name) VALUES (%s)", (topic_name[:120],))

    topic_id = data.get("topic_id")
    if topic_id in (None, "", 0):
        return None
    try:
        topic_id = int(topic_id)
    except (TypeError, ValueError):
        return None
    found = query("SELECT id FROM topics WHERE id = %s", (topic_id,), one=True)
    return found["id"] if found else None


def parse_entry(data):
    title = (data.get("title") or "").strip()
    source = (data.get("source") or "").strip()
    if not title:
        return None, "Le titre est obligatoire."
    if not source:
        return None, "La source est obligatoire."
    kind = data.get("kind") if data.get("kind") in ("web", "ai") else "ai"
    values = {
        "topic_id": resolve_topic(data),
        "kind": kind,
        "source": source[:80],
        "title": title[:255],
        "question": (data.get("question") or "").strip() or None,
        "answer": (data.get("answer") or "").strip() or None,
        "url": (data.get("url") or "").strip()[:500] or None,
        "tags": normalize_tags(data.get("tags")),
    }
    return values, None


@api.errorhandler(Exception)
def handle_error(exc):
    if isinstance(exc, HTTPException):
        return error(exc.description, exc.code)
    current_app.logger.exception(exc)
    return error("Erreur serveur : vérifiez la connexion à MariaDB.", 500)


# ---------- Statistiques ----------
@api.get("/stats")
def stats():
    totals = query(
        "SELECT COUNT(*) AS total, SUM(kind = 'web') AS web, SUM(kind = 'ai') AS ai FROM entries",
        one=True,
    )
    topics = query("SELECT COUNT(*) AS n FROM topics", one=True)["n"]
    by_source = query(
        "SELECT source, COUNT(*) AS n FROM entries GROUP BY source ORDER BY n DESC, source LIMIT 8"
    )
    recent = query(
        f"SELECT {LIST_COLUMNS} {FROM_JOIN} ORDER BY e.created_at DESC, e.id DESC LIMIT 6"
    )
    return jsonify(
        {
            "total": int(totals["total"] or 0),
            "web": int(totals["web"] or 0),
            "ai": int(totals["ai"] or 0),
            "topics": int(topics),
            "by_source": by_source,
            "recent": [clean(r) for r in recent],
        }
    )


@api.get("/sources")
def sources():
    kind = request.args.get("kind", "")
    where = " WHERE kind = %s" if kind in ("web", "ai") else ""
    params = (kind,) if kind in ("web", "ai") else ()
    rows = query(
        "SELECT name FROM sources" + where + " "
        "UNION SELECT DISTINCT source AS name FROM entries"
        + (" WHERE kind = %s" if kind in ("web", "ai") else "")
        + " ORDER BY name",
        params + params,
    )
    return jsonify([r["name"] for r in rows])


@api.post("/sources")
def create_source():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    kind = data.get("kind") if data.get("kind") in ("web", "ai") else "ai"
    if not name:
        return error("Le nom de la source est obligatoire.")
    try:
        source_id = execute(
            "INSERT INTO sources (kind, name) VALUES (%s, %s)",
            (kind, name[:80]),
        )
    except IntegrityError:
        return error("Cette source existe déjà.", 409)
    return jsonify({"id": source_id, "kind": kind, "name": name[:80]}), 201


# ---------- Sujets ----------
@api.get("/topics")
def list_topics():
    sort = request.args.get("sort", "name_asc")
    order_by = {
        "name_asc": "t.name ASC",
        "name_desc": "t.name DESC",
        "modified_desc": "last_modified_at DESC, t.name ASC",
        "modified_asc": "last_modified_at ASC, t.name ASC",
    }.get(sort, "t.name ASC")

    rows = query(
        """
        SELECT
            t.id,
            t.name,
            t.created_at,
            COALESCE(MAX(e.updated_at), t.created_at) AS last_modified_at,
            COUNT(e.id) AS entries_count
        FROM topics t LEFT JOIN entries e ON e.topic_id = t.id
        GROUP BY t.id, t.name, t.created_at
        ORDER BY """
        + order_by
    )
    return jsonify([clean(r) for r in rows])


@api.post("/topics")
def create_topic():
    name = ((request.get_json(silent=True) or {}).get("name") or "").strip()
    if not name:
        return error("Le nom du sujet est obligatoire.")
    try:
        topic_id = execute("INSERT INTO topics (name) VALUES (%s)", (name[:120],))
    except IntegrityError:
        return error("Ce sujet existe déjà.", 409)
    return jsonify({"id": topic_id, "name": name[:120]}), 201


@api.put("/topics/<int:topic_id>")
def update_topic(topic_id):
    name = ((request.get_json(silent=True) or {}).get("name") or "").strip()
    if not name:
        return error("Le nom du sujet est obligatoire.")
    try:
        execute("UPDATE topics SET name = %s WHERE id = %s", (name[:120], topic_id))
    except IntegrityError:
        return error("Ce sujet existe déjà.", 409)
    return jsonify({"id": topic_id, "name": name[:120]})


@api.delete("/topics/<int:topic_id>")
def delete_topic(topic_id):
    execute("DELETE FROM topics WHERE id = %s", (topic_id,))
    return jsonify({"ok": True})


# ---------- Entrées ----------
@api.get("/entries")
def list_entries():
    where, params = [], []

    for term in request.args.get("q", "").split():
        pattern = like(term)
        where.append(
            "(e.title LIKE %s OR e.question LIKE %s OR e.answer LIKE %s "
            "OR e.tags LIKE %s OR e.source LIKE %s OR t.name LIKE %s)"
        )
        params.extend([pattern] * 6)

    kind = request.args.get("kind", "")
    if kind in ("web", "ai"):
        where.append("e.kind = %s")
        params.append(kind)

    source = request.args.get("source", "").strip()
    if source:
        where.append("e.source = %s")
        params.append(source)

    topic_id = request.args.get("topic_id", "").strip()
    if topic_id.isdigit():
        where.append("e.topic_id = %s")
        params.append(int(topic_id))

    clause = ("WHERE " + " AND ".join(where)) if where else ""
    per_page = min(max(request.args.get("per_page", 12, type=int), 1), 50)
    page = max(request.args.get("page", 1, type=int), 1)

    total = query(f"SELECT COUNT(*) AS n {FROM_JOIN} {clause}", params, one=True)["n"]
    rows = query(
        f"SELECT {LIST_COLUMNS} {FROM_JOIN} {clause} "
        "ORDER BY e.created_at DESC, e.id DESC LIMIT %s OFFSET %s",
        params + [per_page, (page - 1) * per_page],
    )
    pages = max((total + per_page - 1) // per_page, 1)
    return jsonify(
        {"items": [clean(r) for r in rows], "total": total, "page": page, "pages": pages}
    )


@api.get("/entries/<int:entry_id>")
def get_entry(entry_id):
    row = query(
        "SELECT e.*, t.name AS topic_name FROM entries e "
        "LEFT JOIN topics t ON t.id = e.topic_id WHERE e.id = %s",
        (entry_id,),
        one=True,
    )
    if not row:
        return error("Entrée introuvable.", 404)
    return jsonify(clean(row))


@api.post("/entries")
def create_entry():
    values, message = parse_entry(request.get_json(silent=True) or {})
    if message:
        return error(message)
    entry_id = execute(
        """INSERT INTO entries (topic_id, kind, source, title, question, answer, url, tags)
           VALUES (%(topic_id)s, %(kind)s, %(source)s, %(title)s, %(question)s,
                   %(answer)s, %(url)s, %(tags)s)""",
        values,
    )
    return jsonify({"id": entry_id}), 201


@api.put("/entries/<int:entry_id>")
def update_entry(entry_id):
    if not query("SELECT id FROM entries WHERE id = %s", (entry_id,), one=True):
        return error("Entrée introuvable.", 404)
    values, message = parse_entry(request.get_json(silent=True) or {})
    if message:
        return error(message)
    values["id"] = entry_id
    execute(
        """UPDATE entries SET topic_id = %(topic_id)s, kind = %(kind)s, source = %(source)s,
           title = %(title)s, question = %(question)s, answer = %(answer)s,
           url = %(url)s, tags = %(tags)s WHERE id = %(id)s""",
        values,
    )
    return jsonify({"id": entry_id})


@api.delete("/entries/<int:entry_id>")
def delete_entry(entry_id):
    execute("DELETE FROM entries WHERE id = %s", (entry_id,))
    return jsonify({"ok": True})