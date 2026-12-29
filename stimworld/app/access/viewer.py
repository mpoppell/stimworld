"""Viewer (access)
For: what one account, or Home Assistant's shared view, may see, and filtering the state the screens get through it.
Remember: a Health item never shows through a connection; it shows only to Everything accounts, or when it's assigned. A task an Assigned account added shows to whoever sees what it's connected to (_shared_with)."""

from __future__ import annotations

import copy
from dataclasses import dataclass

from ..views_list import ViewsList
from .. import appearance, task_layout
from ..work import DEFAULT_SETTINGS
from .accounts import Accounts

SHOWN_SETTINGS = ("working_days", "work_start", "work_end", "wfh_context", "pomodoro", "undo_minutes", "focus_cap",
                  "default_stream", "timer_limit_hours")  # what the screens need to draw a day; nothing private


@dataclass(frozen=True)
class Viewer:
    level: str  # everything, assigned, nothing, or shared (Home Assistant's own entities)
    user_id: str | None = None
    name: str = ""

    @classmethod
    def shared(cls) -> "Viewer":
        return cls("shared")

    @property
    def everything(self) -> bool:
        return self.level == "everything"

    def visible(self, engine) -> tuple[set[int], set[int], set[int]]:
        """(task ids, thing ids, tasks shown only because they're one connection away)."""
        db = engine.db
        health_t = {r["id"] for r in db.all("SELECT id FROM items WHERE health = 1")}
        health_h = {r["id"] for r in db.all("SELECT id FROM things WHERE health = 1")}
        all_t = {r["id"] for r in db.all("SELECT id FROM items")}
        all_h = {r["id"] for r in db.all("SELECT id FROM things")}
        if self.level == "everything":
            return all_t, all_h, set()
        if self.level == "shared":
            return all_t - health_t, all_h - health_h, set()
        if self.level != "assigned" or not self.user_id:
            return set(), set(), set()
        mine = Accounts(db, engine.clock).assigned_of(self.user_id)
        mine_t = {i for k, i in mine if k == "task"}
        mine_h = {i for k, i in mine if k == "thing"}
        near_t, near_h = set(), set()
        if mine_t:
            marks = ",".join("?" * len(mine_t))
            ids = list(mine_t)
            for r in db.all(f"SELECT a_kind, a_id, b_kind, b_id FROM connections WHERE (a_kind = 'task' AND a_id IN ({marks})) "
                            f"OR (b_kind = 'task' AND b_id IN ({marks}))", ids + ids):
                for (k, i), (ok, oi) in (((r["a_kind"], r["a_id"]), (r["b_kind"], r["b_id"])),
                                         ((r["b_kind"], r["b_id"]), (r["a_kind"], r["a_id"]))):
                    if k != "task" or i not in mine_t:
                        continue
                    if ok == "task" and oi not in health_t:
                        near_t.add(oi)
                    elif ok == "thing" and oi not in health_h:
                        near_h.add(oi)
            near_h |= {r["thing_id"] for r in db.all(f"SELECT thing_id FROM items WHERE id IN ({marks}) AND thing_id IS NOT NULL", ids)
                       if r["thing_id"] not in health_h}
        things = (mine_h | near_h) & all_h
        parents = {r["id"]: r["parent_id"] for r in db.all("SELECT id, parent_id FROM things")}
        for h in list(things):  # the places they sit in, so the Blueprint can draw them
            p = parents.get(h)
            while p and p not in things and p not in health_h:
                things.add(p)
                p = parents.get(p)
        near_t |= self._shared_with(db, mine_t | near_t, things, health_t)
        tasks = (mine_t | near_t) & all_t
        return tasks, things, near_t - mine_t

    @staticmethod
    def _shared_with(db, tasks: set[int], things: set[int], health_t: set[int]) -> set[int]:
        """Tasks an Assigned account added (shared_by_connections) that connect straight to a task or thing seen here.
        They show as one connection away, never in this account's own lists; what they connect to stays as it was."""
        shared = {r["id"] for r in db.all("SELECT id FROM items WHERE shared_by_connections = 1")} - health_t - tasks
        if not shared:
            return set()
        seen = {("task", i) for i in tasks} | {("thing", i) for i in things}
        out = set()
        for r in db.all("SELECT a_kind, a_id, b_kind, b_id FROM connections WHERE (a_kind = 'task' AND a_id IN ({0})) "
                        "OR (b_kind = 'task' AND b_id IN ({0}))".format(",".join("?" * len(shared))), list(shared) * 2):
            for (k, i), other in (((r["a_kind"], r["a_id"]), (r["b_kind"], r["b_id"])), ((r["b_kind"], r["b_id"]), (r["a_kind"], r["a_id"]))):
                if k == "task" and i in shared and other in seen:
                    out.add(i)
        return out

    def filter_state(self, engine, state: dict) -> dict:
        s = copy.copy(state)
        accounts = Accounts(engine.db, engine.clock)
        s["viewer"] = {"level": self.level, "user_id": self.user_id, "name": self.name}
        s["task_layout"] = task_layout.layouts(engine.db, self.user_id)
        s["appearance"] = appearance.appearance_of(engine.db, self.user_id)  # each account's own, whatever its level
        assigned = accounts.all_assigned()
        if self.everything:
            s["items"] = [{**i, "assigned": assigned.get(("task", i["id"]), [])} for i in state["items"]]
            s["register"] = {**state["register"], "things": [{**t, "assigned": assigned.get(("thing", t["id"]), [])}
                                                             for t in state["register"]["things"]]}
            s["accounts"] = accounts.all()
            s["health"] = engine.health()
            return s
        s["meeting_asks"] = []  # the questions name tasks and meetings: Everything only
        s["block_ask"] = None  # the time-block queue runs for Everything accounts only
        s["to_move"] = 0
        s["templates"] = []  # templates are Everything accounts' own plans, and never go to Home Assistant
        s["views"] = ViewsList(engine.db).built_ins(["calendar", "blueprint"]) if self.level == "assigned" else []  # as they came
        tasks, things, near = self.visible(engine)
        mine = self.user_id

        def task(i: dict) -> dict:
            return {**i, "assigned": [u for u in assigned.get(("task", i["id"]), []) if u == mine],
                    "connections": [c for c in i.get("connections", []) if c.get("other") in tasks],
                    "to_get": [g for g in i.get("to_get", []) if seen_end(g["other"])]}

        def seen_end(e: dict) -> bool:  # a medicine is Health's: never theirs to see
            return e.get("id") in (tasks if e.get("kind") == "task" else things if e.get("kind") == "thing" else set())

        # its lists hold only its own tasks; one connection away shows only in the connections (title and status)
        own = tasks - near if self.level == "assigned" else tasks
        s["items"] = [task(i) for i in state["items"] if i["id"] in own]
        shown = {i["id"] for i in s["items"]}
        s["worked"] = [w for w in state.get("worked", []) if w["item_id"] in shown]  # a task's worked time goes where the task goes
        s["reminders"] = [r for r in state.get("reminders", []) if r["item_id"] in shown]  # so do its reminders
        reg = state["register"]
        s["register"] = {**reg, "things": [{**t, "assigned": [u for u in assigned.get(("thing", t["id"]), []) if u == mine]}
                                           for t in reg["things"] if t["id"] in things],
                         "ties": [t for t in reg.get("ties", []) if t.get("from_id") in things and t.get("to_id") in things],
                         "files": [f for f in reg.get("files", []) if _owned_by(f.get("owner"), tasks, things)]}
        if self.level == "shared":
            return s
        defaults = copy.deepcopy(DEFAULT_SETTINGS)
        s["settings"] = {**defaults, "notify_targets": [], "calendars": {}, "asana": {}, "gmail_bridge_url": "",
                         **{k: state["settings"].get(k, defaults.get(k)) for k in SHOWN_SETTINGS}}
        s["agenda"] = {**state["agenda"], "events": []}
        s["rules"] = []
        s["accounts"] = []
        timer = dict(state.get("timer") or {})
        if timer.get("item_id") not in tasks:
            timer.update(item_id=None, intent=None)
        if timer.get("meeting"):  # no calendar for these accounts, so not which meeting
            timer["meeting"] = {**timer["meeting"], "id": None, "title": "a meeting"}
        timer.pop("meetings_skipped", None)
        s["timer"] = timer
        return s


def _owner_end(owner) -> tuple[str, int] | None:
    kind, _, raw = str(owner or "").partition(":")
    return (kind, int(raw)) if kind in ("task", "thing") and raw.isdigit() else None


def _owned_by(owner, tasks: set[int], things: set[int]) -> bool:
    end = _owner_end(owner)
    return bool(end) and end[1] in (tasks if end[0] == "task" else things)
