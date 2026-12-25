"""Adding (access)
For: what an Assigned account may add: a task with the plain fields, and connections between what it can see, one end its own.
Remember: a task it adds is assigned to it and marked shared_by_connections, so whoever sees what it's connected to sees it (viewer.py)."""

from __future__ import annotations

from .accounts import Accounts
from .viewer import Viewer

NEW_TASK_FIELDS = {"title", "description", "planned_day", "planned_week", "planned_time", "due", "context", "estimate",
                   "importance", "link", "remind_at"}
QUICK_FIELDS = {"text", "context", "planned_day", "focus"}
CONNECT_KINDS = {"connected", "dependency", "get", "where", "subtask", "leads_to"}


def _seen(engine, v: Viewer, end) -> bool:
    if not isinstance(end, dict) or "new" in end:
        return False  # it adds a task first, then connects it
    kind, ident = end.get("kind"), end.get("id")
    tasks, things, _ = v.visible(engine)
    try:
        return int(ident) in (tasks if kind == "task" else things if kind == "thing" else set())  # never a medicine or meeting
    except (TypeError, ValueError):
        return False


def may_add(body) -> bool:
    return isinstance(body, dict) and set(body) <= NEW_TASK_FIELDS and bool(str(body.get("title") or "").strip())


def may_quick_add(engine, v: Viewer, body) -> bool:
    if not isinstance(body, dict) or not set(body) <= QUICK_FIELDS:
        return False
    parent = engine.work.parse_quick(str(body.get("text") or ""), body.get("context")).get("parent")
    return not parent or (parent["id"] is not None and _seen(engine, v, {"kind": "task", "id": parent["id"]}))


def may_connect(engine, v: Viewer, body) -> bool:
    if not isinstance(body, dict) or body.get("kind", "connected") not in CONNECT_KINDS:
        return False
    a, b = body.get("a"), body.get("b")
    if not (_seen(engine, v, a) and _seen(engine, v, b)):
        return False
    mine = Accounts(engine.db, engine.clock).assigned_of(v.user_id or "")
    return any(e.get("kind") == "task" and ("task", int(e["id"])) in mine for e in (a, b))


def may_search(engine, v: Viewer, from_end: str) -> bool:
    kind, _, ident = str(from_end).partition(":")
    return _seen(engine, v, {"kind": kind, "id": ident})


def own_new_task(engine, v: Viewer | None, item_id: int) -> None:
    """A task an Assigned account just added: its own, and shared with whoever sees what it's connected to."""
    if v is None or v.level != "assigned" or not v.user_id:
        return
    Accounts(engine.db, engine.clock).assign("task", item_id, [v.user_id])
    engine.db.run("UPDATE items SET shared_by_connections = 1 WHERE id = ?", (item_id,))
