"""Saved views
For: named views, each a name and a setup of how something is shown, kept in one key: the Blueprint's and the tasks'.
Remember: a view only stores how things are shown, never the things. Its id never changes."""

from __future__ import annotations

import json
import secrets

from .db import NotFound
from .work import ValidationError


class SavedViews:
    def __init__(self, db, key: str):
        self.db, self.key = db, key

    def all(self) -> list[dict]:
        return list(self.db.kv_get(self.key, []) or [])

    def save(self, data: dict, view_id: str | None = None) -> dict:
        views = self.all()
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
        self.db.kv_set(self.key, views)
        return v

    def remove(self, view_id: str) -> None:
        self.db.kv_set(self.key, [v for v in self.all() if v["id"] != view_id])
