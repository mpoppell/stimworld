"""Task fields (work)
For: fields of your own on tasks (Cost, Supplier, Stage…): making, renaming, changing and removing them, and checking the values a task holds.
Remember: a field's key never changes once made; its label can. Values are kept in the task's extra (in Stimworld, not sent to Asana).
A removed field's values stay on each task, hidden, so removing the wrong one does no harm."""

from __future__ import annotations

import json
import re
from typing import Any

from ..db import NotFound
from .basics import ValidationError, _date, safe_link

TYPES = ("text", "number", "date", "url", "longtext", "select")
WRONG_TYPE = "A field is text, long text, a number, a date, a link or a choice"
MOST = 40


def _label(raw: Any) -> str:
    label = " ".join(str(raw or "").split())[:60]
    if not label:
        raise ValidationError("Give the field a name")
    return label


def _choices(raw: Any) -> list[str]:
    out: list[str] = []
    for c in raw if isinstance(raw, list) else str(raw or "").split(","):
        c = " ".join(str(c).split())[:60]
        if c and c not in out:
            out.append(c)
    return out[:50]


def clean_value(field: dict, raw: Any) -> Any:
    """The value as kept, or None to clear it."""
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return None
    kind, label = field["type"], field["label"]
    if kind == "number":
        try:
            n = float(str(raw).replace(",", "").strip())
        except ValueError:
            raise ValidationError(f"{label} is a number") from None
        if n != n or abs(n) > 1e15:
            raise ValidationError(f"{label} is a number")
        return int(n) if n.is_integer() else n
    if kind == "date":
        return _date(str(raw), label)
    if kind == "url":
        return safe_link(str(raw).strip())
    if kind == "select":
        value = " ".join(str(raw).split())
        if value not in field.get("choices", []):
            raise ValidationError(f"{label} is one of its choices")
        return value
    if kind == "longtext":
        return str(raw).strip()[:4000]
    return " ".join(str(raw).split())[:300]


class TaskFieldsPart:
    def task_fields(self) -> list[dict]:
        return list(self.db.kv_get("task_fields", []) or [])

    def add_task_field(self, data: dict) -> dict:
        label, kind = _label(data.get("label")), data.get("type") or "text"
        if kind not in TYPES:
            raise ValidationError(WRONG_TYPE)
        fields = self.task_fields()
        if len(fields) >= MOST:
            raise ValidationError(f"Tasks can have up to {MOST} fields of your own")
        base = "x_" + (re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_")[:30] or "field")
        key, n = base, 2
        while any(f["key"] == key for f in fields):
            key, n = f"{base}_{n}", n + 1
        field = {"key": key, "label": label, "type": kind}
        if kind == "select":
            field["choices"] = _choices(data.get("choices"))
        self.db.kv_set("task_fields", [*fields, field])
        return field

    def update_task_field(self, key: str, data: dict) -> None:
        fields = self.task_fields()
        f = next((f for f in fields if f["key"] == key), None)
        if not f:
            raise NotFound("That field isn't there any more")
        if "label" in data:
            f["label"] = _label(data.get("label"))
        if "type" in data:
            if data["type"] not in TYPES:
                raise ValidationError(WRONG_TYPE)
            f["type"] = data["type"]
        if f["type"] == "select":
            f["choices"] = _choices(data.get("choices", f.get("choices")))
        else:
            f.pop("choices", None)
        self.db.kv_set("task_fields", fields)

    def remove_task_field(self, key: str) -> None:
        self.db.kv_set("task_fields", [f for f in self.task_fields() if f["key"] != key])

    def set_field_values(self, item_id: int, values: Any) -> None:
        """Change only the values sent; an empty one clears that field."""
        if not isinstance(values, dict):
            raise ValidationError("Fields are sent by their key")
        known = {f["key"]: f for f in self.task_fields()}
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        kept = dict(extra.get("fields") or {})
        for key, raw in values.items():
            if key not in known:
                raise ValidationError("That field isn't there any more")
            value = clean_value(known[key], raw)
            if value is None:
                kept.pop(key, None)
            else:
                kept[key] = value
        if kept:
            extra["fields"] = kept
        else:
            extra.pop("fields", None)
        self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), item_id))
