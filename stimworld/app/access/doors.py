"""Doors (access)
For: working out who's asking from Home Assistant's headers, and refusing what their level can't use.
Remember: an Assigned account may use only the routes listed in ASSIGNED; anything not listed is refused, so a new route stays closed to it until it's added here on purpose."""

from __future__ import annotations

import re
import time

from fastapi import HTTPException, Request

from .accounts import Accounts
from .adding import may_add, may_connect, may_quick_add, may_search
from .current import VIEWER
from .viewer import Viewer

PRESENCE_SECONDS = 300
BULK_BY_ASSIGNED = {"planned_day", "planned_week", "unplan", "focus", "status", "complete"}  # status: their markers, as the Board sets them
EDITABLE_BY_ASSIGNED = {"checklist", "fields", "planned_day", "planned_week", "planned_time", "description", "remind_at", "estimate"}

# (method, path, what the id must be): "mine" = assigned to this account, "seen" = visible to it
ASSIGNED = [
    ("GET", r"/api/state", None), ("GET", r"/api/stream", None), ("GET", r"/api/game", None),
    ("GET", r"/api/game/doc/.+", None), ("GET", r"/api/game/replay", None),  # filtered inside (app/replay)
    ("PUT", r"/api/appearance", None),  # their own text size, spacing and colours
    ("PUT", r"/api/task-layout", None), ("DELETE", r"/api/task-layout", None),  # their own layout; everyone's is refused inside
    ("GET", r"/api/outline/(task|thing)/(\d+)", "seen"),
    ("GET", r"/api/files/(\d+)/thumb", "file"),
    ("PATCH", r"/api/items/(\d+)", "mine"),
    ("POST", r"/api/items/(\d+)/markers", "mine"),
    ("POST", r"/api/items/(\d+)/(complete|reopen)", "mine"),
    ("POST", r"/api/plan", "plan"),
    ("POST", r"/api/items/bulk", "bulk"),  # its own tasks, and only what it may do to one
    ("POST", r"/api/undo", None),
    ("POST", r"/api/items", "add"), ("POST", r"/api/quick-add", "add"), ("POST", r"/api/quick-add/preview", None),  # a task of its own, with the plain fields
    ("POST", r"/api/connections", "connect"), ("GET", r"/api/connect/search", "search"),  # only between what it sees
]
NOTHING = [("GET", r"/api/state", None), ("GET", r"/api/stream", None)]


async def presence_user(engine) -> str | None:
    """The account of the person in Settings → presence, asked of Home Assistant at most every 5 minutes."""
    cached = getattr(engine, "_presence_user", None)
    if cached and time.monotonic() - cached[1] < PRESENCE_SECONDS:
        return cached[0]
    found = None
    if engine.ha.configured:
        try:
            st = await engine.ha.get_state(engine.work.settings().get("presence_entity") or "")
            found = ((st or {}).get("attributes") or {}).get("user_id") or None
        except Exception:  # Home Assistant away: decide without it
            found = None
    engine._presence_user = (found, time.monotonic())
    return found


async def who(request: Request, engine, dev_mode: bool) -> Viewer:
    uid = request.headers.get("X-Remote-User-Id") or ""
    if not uid:
        return Viewer("everything", "dev", "Dev") if dev_mode else Viewer("nothing")
    name = request.headers.get("X-Remote-User-Display-Name") or request.headers.get("X-Remote-User-Name") or ""
    row = Accounts(engine.db, engine.clock).seen(uid, name, await presence_user(engine))
    return Viewer(row["level"], uid, row["name"])


def _mine(engine, viewer: Viewer, task_id: int) -> bool:
    return ("task", task_id) in Accounts(engine.db, engine.clock).assigned_of(viewer.user_id or "")


async def check(request: Request, engine) -> None:
    """Refuse a request this account's level can't make. Everything accounts and Stimworld's own calls pass."""
    v = VIEWER.get()
    if v is None or v.everything:
        return
    path, method = request.url.path, request.method
    for m, pattern, rule in (ASSIGNED if v.level == "assigned" else NOTHING):
        hit = re.fullmatch(pattern, path)
        if m != method or not hit:
            continue
        if rule is None:
            return
        if rule == "seen":
            tasks, things, _ = v.visible(engine)
            if int(hit.group(2)) in (tasks if hit.group(1) == "task" else things):
                return
        elif rule == "file":
            row = engine.db.one("SELECT owner_kind, owner_id FROM files WHERE id = ?", (int(hit.group(1)),))
            tasks, things, _ = v.visible(engine)
            if row and row["owner_id"] in (tasks if row["owner_kind"] == "task" else things):
                return
        elif rule == "mine" and _mine(engine, v, int(hit.group(1))):
            if method != "PATCH":
                return
            body = await request.json()
            if isinstance(body, dict) and set(body) <= EDITABLE_BY_ASSIGNED:
                return
        elif rule == "add":
            body = await request.json()
            if (may_quick_add(engine, v, body) if path.endswith("quick-add") else may_add(body)):
                return
        elif rule == "connect":
            if may_connect(engine, v, await request.json()):
                return
        elif rule == "search":
            if may_search(engine, v, request.query_params.get("from") or ""):
                return
        elif rule == "bulk":
            body = await request.json()
            ids, change = (body.get("ids"), body.get("change")) if isinstance(body, dict) else (None, None)
            if (isinstance(change, dict) and set(change) <= BULK_BY_ASSIGNED and isinstance(ids, list) and ids
                    and all(isinstance(i, int) and _mine(engine, v, i) for i in ids)):
                return
        elif rule == "plan":
            body = await request.json()
            slots = (body or {}).get("slots") or [] if isinstance(body, dict) else []
            if all(isinstance(s, dict) and _mine(engine, v, int(s.get("item") or 0)) for s in slots):
                return
        break
    raise HTTPException(403, "Your account can't do that in Stimworld")


def filter_outline(engine, viewer: Viewer, data: dict) -> dict:
    if viewer is None or viewer.everything:
        return data
    tasks, things, _ = viewer.visible(engine)
    ok = lambda e: e.get("id") in (tasks if e.get("kind") == "task" else things if e.get("kind") == "thing" else set())
    groups = []
    for g in data.get("groups", []):
        rows = [r for r in g["rows"] if ok(r["end"])]
        if rows:
            groups.append({**g, "rows": rows, "count": len(rows)})
    return {**data, "groups": groups}


def filter_game(engine, viewer: Viewer, data: dict) -> dict:
    if viewer is None or viewer.everything:
        return data
    tasks, _, _ = viewer.visible(engine)

    def keep(value):
        if isinstance(value, list):
            return [x for x in value if not isinstance(x, dict) or "id" not in x or x["id"] in tasks]
        if isinstance(value, dict):
            return {k: keep(x) for k, x in value.items()}
        return value

    empty = lambda v: [] if isinstance(v, list) else {} if isinstance(v, dict) else 0 if isinstance(v, (int, float)) else None
    return {**data, "tasks": keep(data.get("tasks")), "upcoming": keep(data.get("upcoming")), "wellbeing": None,
            "well_days": empty(data.get("well_days")), "meetings": [], "meetings_held": empty(data.get("meetings_held"))}
