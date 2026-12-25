"""Connections between tasks: subtasks, dependencies, what a task leads to, and plain links.

- subtask:    the task is part of a bigger one (its parent). One parent each, like Asana.
- dependency: the task can't start until another is done. It's marked Waiting while that one is
              open, and the Waiting comes off (with a phone notice) once everything it depends on is done.
              It can also wait on a thing or a meeting: then Waiting is set, and only taken off by hand.
- leads_to:   the task leads to another task or to a meeting. Leading to one plans it a few days before
              (when it isn't planned already).
- linked:     two tasks belong together, nothing more (stored as "connected").

They live in the one connections list (connections.py); this keeps the rules for tasks.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING, Any

from .connections import LinkError, as_end

if TYPE_CHECKING:
    from .work import Work

KINDS = ("subtask", "dependency", "leads_to", "linked")
STORED = {"linked": "connected"}

__all__ = ["KINDS", "LinkError", "Links", "progress"]


class Links:
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db
        self.ready: list[int] = []  # tasks whose dependencies are all done: the engine tells the phone

    @property
    def c(self):
        return self.work.connections

    # ----- reading -----

    def _row(self, item_id: int) -> dict:
        row = self.db.one("SELECT id, title, status, planned_day, waiting FROM items WHERE id = ?", (item_id,))
        if not row or row["status"] == "gone":
            raise LinkError("That task isn't there any more")
        return row

    def row(self, link_id: int) -> dict | None:
        """A task-to-task connection as it used to read: item_id, target_id."""
        r = self.c.get(link_id)
        if not r:
            return None
        kind = "linked" if r["kind"] == "connected" else r["kind"]
        return {**r, "kind": kind, "item_id": r["a_id"] if r["a_kind"] == "task" else None,
                "target_id": r["b_id"] if r["b_kind"] == "task" else None}

    def asana_rows(self) -> list[dict]:
        return [self.row(r["id"]) for r in self.db.all("SELECT id FROM connections WHERE origin = 'asana'")]

    def _chain(self, start: int, kind: str) -> set[int]:
        """Every task reachable from start by following this kind of link (parents, or what it depends on)."""
        seen: set[int] = set()
        todo = [start]
        while todo:
            cur = todo.pop()
            for r in self.db.all("SELECT b_id FROM connections WHERE kind = ? AND a_kind = 'task' AND a_id = ? "
                                 "AND b_kind = 'task'", (kind, cur)):
                if r["b_id"] not in seen:
                    seen.add(r["b_id"])
                    todo.append(r["b_id"])
        return seen

    def still_waiting(self, item_id: int) -> bool:
        """Something it depends on is still needed: an open task, a thing still on the wish list, or a meeting
        not yet answered Ready."""
        return bool(self.open_blockers(item_id) or self.db.one(
            "SELECT 1 FROM connections c LEFT JOIN things t ON c.b_kind = 'thing' AND t.id = c.b_id "
            "WHERE c.kind = 'dependency' AND c.a_kind = 'task' AND c.a_id = ? AND ("
            "(c.b_kind = 'thing' AND t.status = 'wishlist') OR (c.b_kind = 'meeting' AND COALESCE(c.met, 0) = 0))",
            (item_id,)))

    def open_blockers(self, item_id: int) -> list[int]:
        rows = self.db.all("SELECT c.b_id FROM connections c JOIN items i ON i.id = c.b_id "
                           "WHERE c.kind = 'dependency' AND c.a_kind = 'task' AND c.a_id = ? AND c.b_kind = 'task' "
                           "AND i.status = 'open'", (item_id,))
        return [r["b_id"] for r in rows]

    def _subtree(self, item_id: int) -> set[int]:
        """Every subtask below item_id, however deep."""
        seen: set[int] = set()
        todo = [item_id]
        while todo:
            cur = todo.pop()
            for r in self.db.all("SELECT a_id FROM connections WHERE kind = 'subtask' AND b_kind = 'task' AND b_id = ?",
                                 (cur,)):
                if r["a_id"] not in seen:
                    seen.add(r["a_id"])
                    todo.append(r["a_id"])
        return seen

    # ----- changing -----

    def add(self, kind: str, item_id: int, target_id: int | None = None, event: dict | None = None,
            lead_days: int | None = None, origin: str | None = None, end: Any = None) -> dict:
        """Connect item_id to a task (target_id), to a thing or meeting (end, for a dependency or leads_to),
        or, for leads_to, to a calendar event."""
        if kind not in KINDS:
            raise LinkError("Choose subtask, dependency, leads to or linked")
        item = self._row(int(item_id))
        item_id = item["id"]
        now = self.work._now_iso()
        if kind == "leads_to" and event and not target_id and end is None:
            title = " ".join(str(event.get("title") or "").split())[:200]
            start = str(event.get("start") or "")
            if not title or not start:
                raise LinkError("Choose an event with a title and a date")
            end = ("meeting", self.work.meetings.for_event(event, every=bool(event.get("every")))["id"])
        if end is not None:
            end = as_end(end)
            if end[0] == "task":
                target_id, end = end[1], None
        if end is not None:
            if kind not in ("dependency", "leads_to"):
                raise LinkError("Those two can't be connected that way")
            days = 1 if lead_days is None else max(0, min(int(lead_days), 60))
            with self.db.tx():
                row = self.c.add(kind, ("task", item_id), end, lead_days=days if kind == "leads_to" else None,
                                 origin=origin)
                if kind == "leads_to" and row["lead_days"] != days:
                    self.c.set(row["id"], lead_days=days)
                if kind == "dependency":
                    self._wait_on_end(row, item, end, now)
                if kind == "leads_to" and end[0] == "meeting":
                    self.plan_before_meeting(item_id, end[1], days)
                self.work.log("linked", item_id, {"kind": kind, "to": f"{end[0]}:{end[1]}"})
            return {"id": row["id"]}
        if not target_id:
            raise LinkError("Choose the task to connect it to")
        target = self._row(int(target_id))
        target_id = target["id"]
        if target_id == item_id:
            raise LinkError("A task can't connect to itself")
        stored = STORED.get(kind, kind)
        if stored == "connected" and item_id > target_id:
            item_id, target_id = target_id, item_id  # one row either way round
        exists = self.c.find(stored, ("task", item_id), ("task", target_id))
        if exists:
            if origin and exists["origin"] != origin:  # yours, and now Asana has it too: it follows Asana
                self.c.set(exists["id"], origin=origin)
            return {"id": exists["id"]}
        if kind == "subtask" and target_id in self._subtree(item_id):
            raise LinkError("That would make it a subtask of its own subtask")
        if kind == "dependency" and item_id in self._chain(target_id, "dependency"):
            raise LinkError("They'd each be waiting on the other")
        with self.db.tx():
            if kind == "subtask":  # one parent
                self.db.run("DELETE FROM connections WHERE kind = 'subtask' AND a_kind = 'task' AND a_id = ?", (item_id,))
            auto = 0
            if kind == "dependency" and target["status"] == "open" and item["status"] == "open" and not item["waiting"]:
                self.db.run("UPDATE items SET waiting = 1, updated_at = ? WHERE id = ?", (now, item_id))
                auto = 1
            elif kind == "dependency" and item["waiting"]:
                # already waiting: if another connection set it, this one shares in it
                auto = 1 if self.db.one("SELECT 1 FROM connections WHERE kind = 'dependency' AND a_kind = 'task' "
                                        "AND a_id = ? AND auto_waiting = 1", (item_id,)) else 0
            row = self.c.add(stored, ("task", item_id), ("task", target_id), auto_waiting=auto, origin=origin)
            self.work.log("linked", item_id, {"kind": kind, "to": target_id})
        return {"id": row["id"]}

    def _wait_on_end(self, row: dict, item: dict, end, now: str) -> None:
        """A task now depends on a thing or meeting: it waits while the thing is on the wish list, or for the
        meeting, and that waiting clears itself (auto_waiting) unless the person had already set it by hand."""
        needed = end[0] == "meeting" or bool(self.db.one(
            "SELECT 1 FROM things WHERE id = ? AND status = 'wishlist'", (end[1],)))
        if item["status"] != "open" or not needed:
            return
        if not item["waiting"]:
            self.db.run("UPDATE items SET waiting = 1, updated_at = ? WHERE id = ?", (now, item["id"]))
            self.c.set(row["id"], auto_waiting=1)
        elif self.db.one("SELECT 1 FROM connections WHERE kind = 'dependency' AND a_kind = 'task' AND a_id = ? "
                         "AND auto_waiting = 1 AND id != ?", (item["id"], row["id"])):
            self.c.set(row["id"], auto_waiting=1)  # already waiting because of another: this one shares in it

    def after_thing_changed(self, thing_id: int) -> None:
        """A thing's status changed: tasks waiting only on it go ahead once it's off the wish list, and wait
        again if it's back on."""
        thing = self.db.one("SELECT status FROM things WHERE id = ?", (thing_id,))
        if not thing:
            return
        rows = self.db.all("SELECT c.a_id, c.id FROM connections c JOIN items i ON i.id = c.a_id WHERE c.kind = 'dependency' "
                           "AND c.a_kind = 'task' AND c.b_kind = 'thing' AND c.b_id = ? AND i.status = 'open'", (thing_id,))
        now = self.work._now_iso()
        for r in rows:
            if thing["status"] != "wishlist":
                self._release_if_free(r["a_id"], notify=True)
            elif not self.db.one("SELECT waiting FROM items WHERE id = ?", (r["a_id"],))["waiting"]:
                # back on the wish list: wait again, as a task does when what it depends on is reopened
                self.db.run("UPDATE items SET waiting = 1, updated_at = ? WHERE id = ?", (now, r["a_id"]))
                self.c.set(r["id"], auto_waiting=1)

    def plan_before_meeting(self, item_id: int, meeting_id: int, days: int) -> None:
        """Plan an unplanned open task a few days before the meeting's next occasion."""
        item = self._row(item_id)
        m = self.db.one("SELECT start FROM meetings WHERE id = ?", (meeting_id,))
        if item["planned_day"] or item["status"] != "open" or not m or not m["start"]:
            return
        on = self._event_day(m["start"]) - timedelta(days=days)
        self.db.run("UPDATE items SET planned_day = ?, updated_at = ? WHERE id = ?",
                    (max(on, self.work.today()).isoformat(), self.work._now_iso(), item_id))

    def remove(self, link_id: int) -> None:
        row = self.c.get(link_id)
        if not row:
            return
        with self.db.tx():
            self.c.remove(row["id"])
            if row["kind"] == "dependency" and row["auto_waiting"] and row["b_kind"] == "task":
                self._release_if_free(row["a_id"], notify=False, auto=True)
            self.work.log("unlinked", row["a_id"] if row["a_kind"] == "task" else None,
                          {"kind": "linked" if row["kind"] == "connected" else row["kind"]})

    def _release_if_free(self, item_id: int, notify: bool, auto: bool | None = None) -> bool:
        """Take Waiting off a task we put it on, once no task it depends on is still open.

        Waiting the person set by hand stays."""
        if self.still_waiting(item_id):
            return False
        if auto is None:
            auto = bool(self.db.one("SELECT 1 FROM connections WHERE kind = 'dependency' AND a_kind = 'task' "
                                    "AND a_id = ? AND auto_waiting = 1", (item_id,)))
        row = self.db.one("SELECT status, waiting FROM items WHERE id = ?", (item_id,))
        if not auto or not row or row["status"] != "open":
            return False
        self.db.run("UPDATE connections SET auto_waiting = 0 WHERE kind = 'dependency' AND a_kind = 'task' AND a_id = ?",
                    (item_id,))
        if row["waiting"]:
            self.db.run("UPDATE items SET waiting = 0, updated_at = ? WHERE id = ?", (self.work._now_iso(), item_id))
            if notify:
                self.ready.append(item_id)
        return True

    # ----- when tasks change -----

    def after_complete(self, item_id: int) -> None:
        """A task is done: whatever was only waiting on it is ready."""
        for r in self.db.all("SELECT DISTINCT a_id FROM connections WHERE kind = 'dependency' AND a_kind = 'task' "
                             "AND b_kind = 'task' AND b_id = ?", (item_id,)):
            self._release_if_free(r["a_id"], notify=True)

    def after_reopen(self, item_id: int) -> None:
        """A task is open again: whatever depends on it waits again."""
        now = self.work._now_iso()
        for r in self.db.all("SELECT DISTINCT c.a_id FROM connections c JOIN items i ON i.id = c.a_id "
                             "WHERE c.kind = 'dependency' AND c.a_kind = 'task' AND c.b_kind = 'task' AND c.b_id = ? "
                             "AND i.status = 'open' AND i.waiting = 0", (item_id,)):
            self.db.run("UPDATE items SET waiting = 1, updated_at = ? WHERE id = ?", (now, r["a_id"]))
            self.db.run("UPDATE connections SET auto_waiting = 1 WHERE kind = 'dependency' AND a_kind = 'task' "
                        "AND a_id = ? AND b_kind = 'task' AND b_id = ?", (r["a_id"], item_id))

    def take_ready(self) -> list[int]:
        ready, self.ready = self.ready, []
        return ready

    # ----- for the page -----

    def for_items(self, ids: list[int]) -> dict[int, list[dict]]:
        """Each task's connections to other tasks and meetings, both ways round, as the task panel reads them."""
        if not ids:
            return {}
        marks = ",".join("?" * len(ids))
        rows = self.db.all(f"SELECT * FROM connections WHERE kind IN ('subtask', 'dependency', 'leads_to', 'connected') "
                           f"AND ((a_kind = 'task' AND a_id IN ({marks})) OR (b_kind = 'task' AND b_id IN ({marks})))",
                           ids + ids)
        others = {x for r in rows for x in ((r["a_kind"], r["a_id"]), (r["b_kind"], r["b_id"])) if x[0] == "task"}
        info = {}
        if others:
            tids = [i for _, i in others]
            m2 = ",".join("?" * len(tids))
            info = {r["id"]: r for r in self.db.all(
                f"SELECT id, title, status, planned_day, due FROM items WHERE id IN ({m2})", tids)}
        meetings = {r["id"]: r for r in self.db.all(
            "SELECT * FROM meetings WHERE id IN (SELECT b_id FROM connections WHERE b_kind = 'meeting' "
            f"AND kind = 'leads_to' AND a_kind = 'task' AND a_id IN ({marks}))", ids)}
        wanted = set(ids)
        out: dict[int, list[dict]] = {}

        def add(owner: int, entry: dict, other: int | None) -> None:
            if owner not in wanted:
                return
            if other is not None:
                o = info.get(other)
                if not o or o["status"] not in ("open", "done", "archived"):
                    return
                entry.update(other=other, title=o["title"], status=o["status"],
                             planned_day=o["planned_day"], due=o["due"])
            out.setdefault(owner, []).append(entry)

        for r in rows:
            base = {"link": r["id"], "origin": r["origin"]}
            if r["a_kind"] != "task":
                continue
            a, b = r["a_id"], r["b_id"]
            if r["kind"] == "leads_to" and r["b_kind"] == "meeting":
                m = meetings.get(b)
                if m:
                    add(a, {**base, "kind": "leads_to", "meeting": b, "event": {
                        "title": m["title"], "start": m["start"], "all_day": bool(m["all_day"]),
                        "lead_days": r["lead_days"]}}, None)
                continue
            if r["b_kind"] != "task":
                continue
            if r["kind"] == "subtask":
                add(a, {**base, "kind": "parent"}, b)
                add(b, {**base, "kind": "subtask"}, a)
            elif r["kind"] == "dependency":
                add(a, {**base, "kind": "depends_on"}, b)
                add(b, {**base, "kind": "blocks"}, a)
            elif r["kind"] == "leads_to":
                add(a, {**base, "kind": "leads_to"}, b)
                add(b, {**base, "kind": "led_by"}, a)
            elif r["kind"] == "connected":
                add(a, {**base, "kind": "linked"}, b)
                add(b, {**base, "kind": "linked"}, a)
        return out

    @staticmethod
    def _event_day(start: str) -> date:
        return date.fromisoformat(start[:10]) if len(start) <= 10 else datetime.fromisoformat(start).date()


def progress(entries: list[dict]) -> dict | None:
    subs = [e for e in entries if e["kind"] == "subtask" and e["status"] != "archived"]
    if not subs:
        return None
    return {"done": sum(1 for e in subs if e["status"] == "done"), "total": len(subs)}
