"""Connections between tasks: subtasks, dependencies, what a task leads to, and plain links.

- subtask:    the task is part of a bigger one (its parent). One parent each, like Asana.
- dependency: the task can't start until another is done. It's marked Waiting while that one is
              open, and the Waiting comes off (with a phone notice) once everything it depends on is done.
- leads_to:   the task leads to another task or to a calendar event. Leading to an event plans it a
              few days before (when it isn't planned already).
- linked:     two tasks belong together, nothing more.

Each row reads "item_id <kind> target": the subtask's parent, what it depends on, what it leads to.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING

from .work import ValidationError

if TYPE_CHECKING:
    from .work import Work

KINDS = ("subtask", "dependency", "leads_to", "linked")


class LinkError(ValidationError):
    pass


class Links:
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db
        self.ready: list[int] = []  # tasks whose dependencies are all done: the engine tells the phone

    # ----- reading -----

    def _row(self, item_id: int) -> dict:
        row = self.db.one("SELECT id, title, status, planned_day, waiting FROM items WHERE id = ?", (item_id,))
        if not row or row["status"] == "gone":
            raise LinkError("That task isn't there any more")
        return row

    def _chain(self, start: int, kind: str) -> set[int]:
        """Everything reachable from start by following this kind of link (parents, or what it depends on)."""
        seen: set[int] = set()
        todo = [start]
        while todo:
            cur = todo.pop()
            for r in self.db.all("SELECT target_id FROM links WHERE kind = ? AND item_id = ? AND target_id IS NOT NULL",
                                 (kind, cur)):
                if r["target_id"] not in seen:
                    seen.add(r["target_id"])
                    todo.append(r["target_id"])
        return seen

    def open_blockers(self, item_id: int) -> list[int]:
        rows = self.db.all("SELECT l.target_id FROM links l JOIN items i ON i.id = l.target_id "
                           "WHERE l.kind = 'dependency' AND l.item_id = ? AND i.status = 'open'", (item_id,))
        return [r["target_id"] for r in rows]

    # ----- changing -----

    def add(self, kind: str, item_id: int, target_id: int | None = None, event: dict | None = None,
            lead_days: int | None = None, origin: str | None = None) -> dict:
        """Connect item_id to a task (target_id) or, for leads_to, to a calendar event."""
        if kind not in KINDS:
            raise LinkError("Choose subtask, dependency, leads to or linked")
        item = self._row(int(item_id))
        item_id = item["id"]
        now = self.work._now_iso()
        if kind == "leads_to" and event and not target_id:
            title = " ".join(str(event.get("title") or "").split())[:200]
            start = str(event.get("start") or "")
            if not title or not start:
                raise LinkError("Choose an event with a title and a date")
            days = 1 if lead_days is None else max(0, min(int(lead_days), 60))
            with self.db.tx():
                self.db.run("DELETE FROM links WHERE kind = 'leads_to' AND item_id = ? AND event_key = ?",
                            (item_id, str(event.get("id") or title + start)))
                cur = self.db.run(
                    "INSERT INTO links (kind, item_id, event_key, event_title, event_start, event_all_day, lead_days, "
                    "created_at) VALUES ('leads_to', ?, ?, ?, ?, ?, ?, ?)",
                    (item_id, str(event.get("id") or title + start), title, start, int(bool(event.get("all_day"))),
                     days, now))
                if not item["planned_day"] and item["status"] == "open":
                    on = self._event_day(start) - timedelta(days=days)
                    self.db.run("UPDATE items SET planned_day = ?, updated_at = ? WHERE id = ?",
                                (max(on, self.work.today()).isoformat(), now, item_id))
                self.work.log("linked", item_id, {"kind": kind, "event": title})
            return {"id": cur.lastrowid}
        if not target_id:
            raise LinkError("Choose the task to connect it to")
        target = self._row(int(target_id))
        target_id = target["id"]
        if target_id == item_id:
            raise LinkError("A task can't connect to itself")
        if kind == "linked" and item_id > target_id:
            item_id, target_id = target_id, item_id  # one row either way round
        exists = self.db.one("SELECT id, origin FROM links WHERE kind = ? AND item_id = ? AND target_id = ?",
                             (kind, item_id, target_id))
        if exists:
            if origin and exists["origin"] != origin:  # yours, and now Asana has it too: it follows Asana
                self.db.run("UPDATE links SET origin = ? WHERE id = ?", (origin, exists["id"]))
            return {"id": exists["id"]}
        if kind == "subtask" and target_id in self._subtree(item_id):
            raise LinkError("That would make it a subtask of its own subtask")
        if kind == "dependency" and item_id in self._chain(target_id, "dependency"):
            raise LinkError("They'd each be waiting on the other")
        with self.db.tx():
            if kind == "subtask":
                self.db.run("DELETE FROM links WHERE kind = 'subtask' AND item_id = ?", (item_id,))  # one parent
            auto = 0
            if kind == "dependency" and target["status"] == "open" and item["status"] == "open" and not item["waiting"]:
                self.db.run("UPDATE items SET waiting = 1, updated_at = ? WHERE id = ?", (now, item_id))
                auto = 1
            elif kind == "dependency" and item["waiting"]:
                # already waiting: if another connection set it, this one shares in it
                auto = 1 if self.db.one("SELECT 1 FROM links WHERE kind = 'dependency' AND item_id = ? AND auto_waiting = 1",
                                        (item_id,)) else 0
            cur = self.db.run("INSERT INTO links (kind, item_id, target_id, auto_waiting, origin, created_at) "
                              "VALUES (?, ?, ?, ?, ?, ?)", (kind, item_id, target_id, auto, origin, now))
            self.work.log("linked", item_id, {"kind": kind, "to": target_id})
        return {"id": cur.lastrowid}

    def _subtree(self, item_id: int) -> set[int]:
        """Every subtask below item_id, however deep."""
        seen: set[int] = set()
        todo = [item_id]
        while todo:
            cur = todo.pop()
            for r in self.db.all("SELECT item_id FROM links WHERE kind = 'subtask' AND target_id = ?", (cur,)):
                if r["item_id"] not in seen:
                    seen.add(r["item_id"])
                    todo.append(r["item_id"])
        return seen

    def remove(self, link_id: int) -> None:
        row = self.db.one("SELECT * FROM links WHERE id = ?", (int(link_id),))
        if not row:
            return
        with self.db.tx():
            self.db.run("DELETE FROM links WHERE id = ?", (row["id"],))
            if row["kind"] == "dependency" and row["auto_waiting"]:
                self._release_if_free(row["item_id"], notify=False, auto=True)
            self.work.log("unlinked", row["item_id"], {"kind": row["kind"]})

    def _release_if_free(self, item_id: int, notify: bool, auto: bool | None = None) -> bool:
        """Take Waiting off a task we put it on, once nothing it depends on is still open.

        Waiting the person set by hand stays."""
        if self.open_blockers(item_id):
            return False
        if auto is None:
            auto = bool(self.db.one("SELECT 1 FROM links WHERE kind = 'dependency' AND item_id = ? AND auto_waiting = 1",
                                    (item_id,)))
        row = self.db.one("SELECT status, waiting FROM items WHERE id = ?", (item_id,))
        if not auto or not row or row["status"] != "open":
            return False
        self.db.run("UPDATE links SET auto_waiting = 0 WHERE kind = 'dependency' AND item_id = ?", (item_id,))
        if row["waiting"]:
            self.db.run("UPDATE items SET waiting = 0, updated_at = ? WHERE id = ?", (self.work._now_iso(), item_id))
            if notify:
                self.ready.append(item_id)
        return True

    # ----- when tasks change -----

    def after_complete(self, item_id: int) -> None:
        """A task is done: whatever was only waiting on it is ready."""
        for r in self.db.all("SELECT DISTINCT item_id FROM links WHERE kind = 'dependency' AND target_id = ?", (item_id,)):
            self._release_if_free(r["item_id"], notify=True)

    def after_reopen(self, item_id: int) -> None:
        """A task is open again: whatever depends on it waits again."""
        now = self.work._now_iso()
        for r in self.db.all("SELECT DISTINCT l.item_id FROM links l JOIN items i ON i.id = l.item_id "
                             "WHERE l.kind = 'dependency' AND l.target_id = ? AND i.status = 'open' AND i.waiting = 0",
                             (item_id,)):
            self.db.run("UPDATE items SET waiting = 1, updated_at = ? WHERE id = ?", (now, r["item_id"]))
            self.db.run("UPDATE links SET auto_waiting = 1 WHERE kind = 'dependency' AND item_id = ? AND target_id = ?",
                        (r["item_id"], item_id))

    def take_ready(self) -> list[int]:
        ready, self.ready = self.ready, []
        return ready

    # ----- for the page -----

    def for_items(self, ids: list[int]) -> dict[int, list[dict]]:
        """Each task's connections, both ways round, with the other task's title and status."""
        if not ids:
            return {}
        marks = ",".join("?" * len(ids))
        rows = self.db.all(f"SELECT * FROM links WHERE item_id IN ({marks}) OR target_id IN ({marks})", ids + ids)
        others = {x for r in rows for x in (r["item_id"], r["target_id"]) if x}
        info = {}
        if others:
            m2 = ",".join("?" * len(others))
            info = {r["id"]: r for r in self.db.all(
                f"SELECT id, title, status, planned_day, due FROM items WHERE id IN ({m2})", list(others))}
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
            a, b = r["item_id"], r["target_id"]
            if r["kind"] == "subtask":
                add(a, {**base, "kind": "parent"}, b)
                add(b, {**base, "kind": "subtask"}, a)
            elif r["kind"] == "dependency":
                add(a, {**base, "kind": "depends_on"}, b)
                add(b, {**base, "kind": "blocks"}, a)
            elif r["kind"] == "leads_to" and b:
                add(a, {**base, "kind": "leads_to"}, b)
                add(b, {**base, "kind": "led_by"}, a)
            elif r["kind"] == "leads_to":
                add(a, {**base, "kind": "leads_to", "event": {
                    "title": r["event_title"], "start": r["event_start"], "all_day": bool(r["event_all_day"]),
                    "lead_days": r["lead_days"]}}, None)
            elif r["kind"] == "linked":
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
