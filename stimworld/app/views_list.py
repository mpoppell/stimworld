"""Views list
For: the tab row's views: five built-ins (Calendar, Board, Table, Blueprint, Inbox), the views you make, and your order, kept for every device.
Remember: a built-in is never deleted; what's saved over it is kept as an item with its id, and deleting that resets it.
The old saved views (task_views, register_views) move in once, marked by views_moved."""

from __future__ import annotations

import copy

from .db import NotFound
from .saved_views import SavedViews
from .work import ValidationError

TYPES = {"calendar": ("tasks", "Calendar"), "board": ("tasks", "Board"), "list": ("tasks", "List"), "table": ("tasks", "Table"), "inbox": ("tasks", "Inbox"),
         "tree": ("things", "Tree"), "things-table": ("things", "Table"), "map": ("things", "Map")}
BUILT_IN = [
    {"id": "calendar", "name": "Calendar", "type": "calendar", "setup": {"sub": "day"}},
    {"id": "board", "name": "Board", "type": "board", "setup": {}},
    {"id": "table", "name": "Table", "type": "table", "setup": {}},
    {"id": "blueprint", "name": "Blueprint", "type": "tree", "setup": {"mode": "tree"}},
    {"id": "inbox", "name": "Inbox", "type": "inbox", "setup": {}},
]
BUILT_IN_IDS = [b["id"] for b in BUILT_IN]
THINGS_MODES = {"tree": "tree", "things-table": "table", "map": "map"}


def _out(v: dict, built_in: bool) -> dict:
    return {"id": v["id"], "name": v["name"], "type": v["type"], "source": TYPES[v["type"]][0],
            "setup": v.get("setup") or {}, "built_in": built_in}


class ViewsList:
    def __init__(self, db):
        self.db, self.store = db, SavedViews(db, "views")

    # ----- reading -----

    def all(self) -> list[dict]:
        self._move_old()
        saved = {v["id"]: v for v in self.store.all()}
        built = [_out({**b, **{k: saved[b["id"]][k] for k in ("name", "setup") if b["id"] in saved}}, True) for b in BUILT_IN]
        made = [_out(v, False) for v in self.store.all() if v["id"] not in BUILT_IN_IDS and v.get("type") in TYPES]
        every = built + made
        order = list(self.db.kv_get("views_order", []) or [])
        place = {i: n for n, i in enumerate(order)}
        return sorted(every, key=lambda v: (place.get(v["id"], len(order) + every.index(v))))

    def built_ins(self, ids: list[str]) -> list[dict]:
        """The built-ins as they came, for an account that may only look."""
        return [_out(copy.deepcopy(b), True) for b in BUILT_IN if b["id"] in ids]

    # ----- changing -----

    def make(self, data: dict) -> dict:
        kind = data.get("type")
        if kind not in TYPES:
            raise ValidationError("Pick a type of view")
        label = TYPES[kind][1]
        taken = {v["name"] for v in self.all()}
        name = " ".join(str(data.get("name") or "").split())[:60] or next(
            n for n in [label, *(f"{label} {k}" for k in range(2, 100))] if n not in taken)
        setup = data.get("setup") or ({"mode": THINGS_MODES[kind]} if kind in THINGS_MODES else {})
        v = self.store.save({"name": name, "setup": setup})
        return self._typed(v["id"], kind)

    def change(self, view_id: str, data: dict) -> dict:
        if view_id in BUILT_IN_IDS:
            current = next(v for v in self.all() if v["id"] == view_id)
            if not any(v["id"] == view_id for v in self.store.all()):  # its first change: keep it under its own id
                self._put({"id": view_id, "name": current["name"], "type": current["type"], "setup": current["setup"]})
        elif not any(v["id"] == view_id for v in self.store.all()):
            raise NotFound("That view isn't there any more")
        self.store.save({k: data[k] for k in ("name", "setup") if k in data}, view_id)
        return next(v for v in self.all() if v["id"] == view_id)

    def remove(self, view_id: str) -> None:
        """A view you made goes; a built-in goes back to how it came."""
        self.store.remove(view_id)

    def reorder(self, ids: list) -> None:
        known = [v["id"] for v in self.all()]
        wanted = [i for i in ids if i in known]
        self.db.kv_set("views_order", wanted + [i for i in known if i not in wanted])

    # ----- inside -----

    def _put(self, v: dict) -> None:
        self.db.kv_set("views", [*self.store.all(), v])

    def _typed(self, view_id: str, kind: str) -> dict:
        views = self.store.all()
        for v in views:
            if v["id"] == view_id:
                v["type"] = kind
        self.db.kv_set("views", views)
        return next(v for v in self.all() if v["id"] == view_id)

    def _move_old(self) -> None:
        if self.db.kv_get("views_moved", False):
            return
        moved = list(self.store.all())
        for v in self.db.kv_get("task_views", []) or []:
            setup = dict(v.get("setup") or {})
            kind = "table" if setup.pop("as", "list") == "table" else "board"
            moved.append({"id": v["id"], "name": v["name"], "type": kind, "setup": setup})
        for v in self.db.kv_get("register_views", []) or []:
            setup = dict(v.get("setup") or {})
            mode = setup.get("mode", "tree")
            moved.append({"id": v["id"], "name": v["name"], "type": {"table": "things-table"}.get(mode, mode if mode in TYPES else "tree"), "setup": setup})
        self.db.kv_set("views", moved)
        self.db.kv_set("views_moved", True)
