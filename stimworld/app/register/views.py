"""Saved views (register)
For: the Blueprint's saved views and column names.
Remember: a view only stores how things are shown, never the things."""

from __future__ import annotations

from typing import Any

from ..db import NotFound
from ..saved_views import SavedViews
from .basics import BUILT_IN_COLUMNS, TIE_KINDS


class ViewsPart:
    def view(self) -> dict:
        things = [self._out(r) for r in self.db.all("SELECT * FROM things ORDER BY sort_order, name COLLATE NOCASE")]
        ties = [self._tie_out(r) for r in self.db.all(
            f"SELECT * FROM connections WHERE kind IN ({','.join('?' * len(TIE_KINDS))}) ORDER BY id", TIE_KINDS)]
        return {"things": things, "ties": ties, "fields": self.fields(), "labels": self.db.kv_get("register_labels", {}) or {},
                "views": self.views()}

    def views(self) -> list[dict]:
        return SavedViews(self.db, "register_views").all()

    def save_view(self, data: dict, view_id: str | None = None) -> dict:
        return SavedViews(self.db, "register_views").save(data, view_id)

    def remove_view(self, view_id: str) -> None:
        SavedViews(self.db, "register_views").remove(view_id)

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
