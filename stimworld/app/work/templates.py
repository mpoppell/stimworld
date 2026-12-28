"""Templates (work)
For: a task with its subtasks, saved as a template and made again, each task planned a number of days from a start day.
Remember: a template keeps what a task is (title, notes, streams, importance, estimate, checklist steps, your own fields), never dates done,
assignments or Asana links. Days are offsets from the top task's day; None leaves a task unplanned. Kept in kv "templates"."""

from __future__ import annotations

import json
import secrets
from datetime import date, timedelta
from typing import Any

from ..db import NotFound
from .basics import ValidationError, _date

MOST_TASKS, MOST_DEEP, MOST_DAYS = 100, 6, 365


class TemplatesPart:
    def templates(self) -> list[dict]:
        return list(self.db.kv_get("templates", []) or [])

    def _template(self, template_id: str) -> tuple[list[dict], dict]:
        all_ = self.templates()
        t = next((t for t in all_ if t["id"] == template_id), None)
        if not t:
            raise NotFound("That template isn't there any more")
        return all_, t

    def _node(self, item_id: int, day0: str | None, depth: int, count: list[int]) -> dict:
        count[0] += 1
        if count[0] > MOST_TASKS or depth > MOST_DEEP:
            raise ValidationError(f"A template holds up to {MOST_TASKS} tasks, {MOST_DEEP} deep")
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        streams = [r["key"] for r in self.db.all(
            "SELECT s.key FROM item_streams i JOIN streams s ON s.id = i.stream_id WHERE i.item_id = ? ORDER BY s.id", (item_id,))]
        offset = (date.fromisoformat(row["planned_day"]) - date.fromisoformat(day0)).days if row["planned_day"] and day0 else None
        kids = [r["a_id"] for r in self.db.all(
            "SELECT c.a_id FROM connections c JOIN items i ON i.id = c.a_id WHERE c.kind = 'subtask' AND c.b_kind = 'task' AND c.b_id = ? "
            "AND c.a_kind = 'task' AND i.status != 'deleted' ORDER BY c.a_id", (item_id,))]
        return {
            "key": secrets.token_hex(4), "title": row["title"], "description": row["description"] or "", "streams": streams,
            "importance": row["importance"], "estimate": row["estimate"], "offset": offset,
            "checklist": [s["text"] for s in extra.get("checklist") or []], "fields": dict(extra.get("fields") or {}),
            "children": [self._node(k, day0, depth + 1, count) for k in kids],
        }

    def save_template(self, item_id: int, name: Any = None) -> dict:
        row = self._raw(item_id)
        root = self._node(item_id, row["planned_day"], 1, [0])
        root["offset"] = 0  # the top task is on the start day
        label = " ".join(str(name or row["title"]).split())[:80] or row["title"]
        t = {"id": secrets.token_hex(6), "name": label, "root": root}
        self.db.kv_set("templates", [*self.templates(), t])
        return t

    def update_template(self, template_id: str, data: dict) -> dict:
        all_, t = self._template(template_id)
        if "name" in data:
            name = " ".join(str(data.get("name") or "").split())[:80]
            if not name:
                raise ValidationError("Give the template a name")
            t["name"] = name
        offsets = data.get("offsets") or {}
        if not isinstance(offsets, dict):
            raise ValidationError("Days are sent by each task's key")

        def walk(n: dict) -> None:
            if n["key"] in offsets:
                v = offsets[n["key"]]
                if v is not None:
                    try:
                        v = int(v)
                    except (TypeError, ValueError):
                        raise ValidationError("Days are a whole number, before (-) or after the start") from None
                    if abs(v) > MOST_DAYS:
                        raise ValidationError(f"Up to {MOST_DAYS} days before or after the start")
                n["offset"] = v
            for c in n["children"]:
                walk(c)
        walk(t["root"])
        self.db.kv_set("templates", all_)
        return t

    def remove_template(self, template_id: str) -> None:
        self.db.kv_set("templates", [t for t in self.templates() if t["id"] != template_id])

    def use_template(self, template_id: str, start: Any = None) -> dict:
        _, t = self._template(template_id)
        day0 = date.fromisoformat(_date(start, "Start day")) if start else None
        known = {f["key"] for f in self.task_fields()}

        def make(n: dict, parent: int | None) -> int:
            planned = (day0 + timedelta(days=n["offset"])).isoformat() if day0 and n.get("offset") is not None else None
            data = {"title": n["title"], "description": n.get("description") or "", "importance": n.get("importance") or "normal",
                    "streams": n.get("streams") or [], **({"estimate": n["estimate"]} if n.get("estimate") else {}),
                    **({"planned_day": planned} if planned else {})}
            item = self.create_item(data)
            if n.get("checklist"):
                self.set_checklist(item["id"], [{"text": s} for s in n["checklist"]])
            fields = {k: v for k, v in (n.get("fields") or {}).items() if k in known}
            if fields:
                self.set_field_values(item["id"], fields)
            if parent:
                self.links.add("subtask", item["id"], parent)
            for c in n.get("children") or []:
                make(c, item["id"])
            return item["id"]

        with self.db.tx():
            top = make(t["root"], None)
        self.log("from_template", top, {"template": t["name"]})
        return self.item(top)
