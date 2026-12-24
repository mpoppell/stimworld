"""Custom fields (register)
For: fields you add to places and things.
Remember: a field's key never changes once made; its label can."""

from __future__ import annotations

from typing import Any
import re
from ..db import NotFound
from ..work import ValidationError
from ..work import safe_link
from .basics import BARE_DOMAIN, FIELD_TYPES


class FieldsPart:
    @staticmethod
    def _choices(raw: Any) -> list[str]:
        items = raw if isinstance(raw, list) else str(raw or "").split(",")
        out: list[str] = []
        for c in items:
            c = " ".join(str(c).split())[:60]
            if c and c not in out:
                out.append(c)
        return out[:50]

    def fields(self) -> list[dict]:
        return list(self.db.kv_get("register_fields", []) or [])

    def _imported_links(self, details: dict) -> dict:
        """Airtable links were free text: a bare domain gains https://, and anything else that
        isn't a safe link is left out, so one odd link doesn't stop the whole import."""
        out = dict(details)
        for key in {"link"} | self._link_keys():
            value = str(out.get(key) or "").strip()
            if not value:
                continue
            if BARE_DOMAIN.match(value):
                value = "https://" + value
            try:
                out[key] = safe_link(value)
            except ValidationError:
                out.pop(key)
        return out

    def _link_keys(self) -> set[str]:
        return {f["key"] for f in self.fields() if f.get("type") == "url"}

    def add_field(self, data: dict) -> dict:
        label = " ".join(str(data.get("label") or "").split())[:60]
        if not label:
            raise ValidationError("Give the field a name")
        kind = data.get("type") or "text"
        if kind not in FIELD_TYPES:
            raise ValidationError("A field is text, long text, a number, a date, a link or a choice")
        fields = self.fields()
        base = "x_" + (re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_")[:30] or "field")
        key, n = base, 2
        while any(f["key"] == key for f in fields):
            key, n = f"{base}_{n}", n + 1
        field = {"key": key, "label": label, "type": kind}
        if kind == "select":
            field["choices"] = self._choices(data.get("choices"))
        self.db.kv_set("register_fields", [*fields, field])
        return field

    def update_field(self, key: str, data: dict) -> None:
        fields = self.fields()
        f = next((f for f in fields if f["key"] == key), None)
        if not f:
            raise NotFound("That field isn't there any more")
        if "label" in data:
            label = " ".join(str(data.get("label") or "").split())[:60]
            if not label:
                raise ValidationError("Give the field a name")
            f["label"] = label
        if "type" in data:
            if data["type"] not in FIELD_TYPES:
                raise ValidationError("A field is text, long text, a number, a date, a link or a choice")
            f["type"] = data["type"]
        if "choices" in data or f["type"] == "select":
            f["choices"] = self._choices(data.get("choices", f.get("choices")))
        if f["type"] != "select":
            f.pop("choices", None)
        self.db.kv_set("register_fields", fields)

    def remove_field(self, key: str) -> None:
        """Remove the column. Values already typed stay in each thing's details, hidden."""
        self.db.kv_set("register_fields", [f for f in self.fields() if f["key"] != key])
