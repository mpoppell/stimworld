"""Saved views (register)
For: the Blueprint's saved views and column names.
Remember: a view only stores how things are shown, never the things."""

from __future__ import annotations

from typing import Any
import json
from ..db import NotFound
from ..work import ValidationError
from .basics import BUILT_IN_COLUMNS, TIE_KINDS


class ViewsPart:
    def view(self) -> dict:
        things = [self._out(r) for r in self.db.all("SELECT * FROM things ORDER BY sort_order, name COLLATE NOCASE")]
        ties = [self._tie_out(r) for r in self.db.all(
            f"SELECT * FROM connections WHERE kind IN ({','.join('?' * len(TIE_KINDS))}) ORDER BY id", TIE_KINDS)]
        return {"things": things, "ties": ties, "fields": self.fields(), "labels": self.db.kv_get("register_labels", {}) or {},
                "views": self.views()}

    def views(self) -> list[dict]:
        return list(self.db.kv_get("register_views", []) or [])

    def save_view(self, data: dict, view_id: str | None = None) -> dict:
        import secrets
        views = self.views()
        name = " ".join(str(data.get("name") or "").split())[:60]
        setup = data.get("setup")
        if setup is not None and (not isinstance(setup, dict) or len(json.dumps(setup)) > 20000):
            raise ValidationError("That view is too big to save")
        if view_id:
            v = next((v for v in views if v["id"] == view_id), None)
            if not v:
                raise NotFound("That view isn't there any more")
            if name:
                v["name"] = name
            if setup is not None:
                v["setup"] = setup
        else:
            if not name:
                raise ValidationError("Give the view a name")
            v = {"id": secrets.token_hex(4), "name": name, "setup": setup or {}}
            views.append(v)
        self.db.kv_set("register_views", views)
        return v

    def remove_view(self, view_id: str) -> None:
        self.db.kv_set("register_views", [v for v in self.views() if v["id"] != view_id])

    def rename_column(self, key: str, label: Any) -> None:
        """A built-in column's own name, for everyone. An empty name goes back to the usual one."""
        if key not in BUILT_IN_COLUMNS:
            raise NotFound("That column isn't there")
        labels = dict(self.db.kv_get("register_labels", {}) or {})
        text = " ".join(str(label or "").split())[:60]
        if text:
            labels[key] = text
        else:
            labels.pop(key, None)
        self.db.kv_set("register_labels", labels)
