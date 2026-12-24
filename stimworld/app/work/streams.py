"""Streams (work)
For: making, changing and ordering streams, and which streams a task is in.
Remember: a stream's key is made from its first name and never changes."""

from __future__ import annotations

from typing import Any
import re
from ..db import NotFound
from .basics import ValidationError, _colour, _iso, _todo_entity, slug


class StreamsPart:
    def streams(self, include_archived: bool = False) -> list[dict]:
        sql = "SELECT * FROM streams" + ("" if include_archived else " WHERE archived = 0")
        return self.db.all(sql + " ORDER BY context, sort_order, id")

    def stream(self, stream_id: int) -> dict:
        row = self.db.one("SELECT * FROM streams WHERE id = ?", (stream_id,))
        if not row:
            raise NotFound("No such stream")
        return row

    def find_stream(self, ref: Any) -> dict | None:
        if ref in (None, ""):
            return None
        rows = self.streams(include_archived=True)
        text = str(ref).strip().lower()
        for row in rows:
            if str(row["id"]) == text or row["key"] == text or row["name"].lower() == text:
                return row
        squashed = re.sub(r"[^a-z0-9]", "", text)
        for row in rows:
            if not row["archived"] and (re.sub(r"[^a-z0-9]", "", row["name"].lower()).startswith(squashed)
                                        or row["key"].replace("-", "").startswith(squashed)):
                return row
        return None

    def create_stream(self, data: dict) -> dict:
        name = str(data.get("name") or "").strip()
        if not name:
            raise ValidationError("Give the stream a name")
        ctx = data.get("context")
        if ctx not in ("home", "work"):
            raise ValidationError("A stream belongs to Home or Work")
        key = base = slug(name)
        n = 2
        while self.db.one("SELECT 1 FROM streams WHERE key = ?", (key,)):
            key = f"{base}-{n}"
            n += 1
        top = self.db.one("SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM streams WHERE context = ?", (ctx,))["n"]
        with self.db.tx():
            cur = self.db.run(
                "INSERT INTO streams (key, name, context, color, sort_order, todo_entity, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (key, name[:60], ctx, _colour(data.get("color")), top,
                 _todo_entity(data.get("todo_entity")), _iso(self.clock())))
            self.log("stream_created", None, {"stream": key})
        return self.stream(cur.lastrowid)

    def update_stream(self, stream_id: int, data: dict) -> dict:
        row = self.stream(stream_id)
        changes: dict[str, Any] = {}
        if "name" in data:
            name = str(data["name"] or "").strip()
            if not name:
                raise ValidationError("Give the stream a name")
            changes["name"] = name[:60]
        if "context" in data:
            if data["context"] not in ("home", "work"):
                raise ValidationError("A stream belongs to Home or Work")
            changes["context"] = data["context"]
        if "color" in data:
            changes["color"] = _colour(data["color"])
        if "archived" in data:
            changes["archived"] = 1 if data["archived"] else 0
        if "todo_entity" in data:
            entity = _todo_entity(data["todo_entity"])
            if entity:
                other = self.db.one("SELECT name FROM streams WHERE todo_entity = ? AND id != ?", (entity, stream_id))
                if other:
                    raise ValidationError(f"{entity} is already linked to {other['name']}")
            changes["todo_entity"] = entity
        if not changes:
            return row
        with self.db.tx():
            sets = ", ".join(f"{k} = ?" for k in changes)
            self.db.run(f"UPDATE streams SET {sets} WHERE id = ?", (*changes.values(), stream_id))
            self.log("stream_changed", None, {"stream": row["key"], "fields": sorted(changes)})
        return self.stream(stream_id)

    def order_streams(self, ids: list[int]) -> list[dict]:
        with self.db.tx():
            for i, sid in enumerate(ids):
                self.db.run("UPDATE streams SET sort_order = ? WHERE id = ?", (i, int(sid)))
        return self.streams()

    def _raw(self, item_id: int) -> dict:
        row = self.db.one("SELECT * FROM items WHERE id = ?", (item_id,))
        if not row:
            raise NotFound("No such item")
        return row

    def stream_ids(self, item_id: int) -> list[int]:
        return [r["stream_id"] for r in self.db.all(
            "SELECT s.stream_id FROM item_streams s JOIN streams t ON t.id = s.stream_id "
            "WHERE s.item_id = ? ORDER BY t.context, t.sort_order", (item_id,))]

    def _set_streams(self, item_id: int, stream_ids: list[int]) -> None:
        self.db.run("DELETE FROM item_streams WHERE item_id = ?", (item_id,))
        for sid in dict.fromkeys(stream_ids):
            self.db.run("INSERT OR IGNORE INTO item_streams (item_id, stream_id) VALUES (?, ?)", (item_id, sid))

    def _resolve_streams(self, refs: Any) -> list[int]:
        ids = []
        for ref in refs or []:
            row = self.find_stream(ref)
            if not row:
                raise ValidationError(f"There's no stream called {ref}")
            ids.append(row["id"])
        return list(dict.fromkeys(ids))
