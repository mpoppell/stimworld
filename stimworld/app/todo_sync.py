"""Two-way sync between streams and Home Assistant to-do lists.

A stream can be linked to one to-do list (Shopping -> todo.shopping_list). Its items appear
in the stream with the key ha_todo:<list>:<uid>, so they keep their identity when renamed.

- Reading: todo.get_items. The first read of a list is a baseline: those items already
  existed and aren't reported as new. Later reads record what appeared, changed, was ticked
  off, left the list or came back. A change is taken from Home Assistant only when its value
  differs from the one last seen there, so our own changes don't bounce back.
- Writing: a change made in the app marks the item to push (extra.push = add, update or
  remove). Pushes are sent straight away and retried on every sync until they succeed.
  Changes waiting to be pushed win over Home Assistant's for that item.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Callable

from .db import Database
from .ha import HomeAssistant
from .work import Work, due_day

log = logging.getLogger(__name__)

# TodoListEntityFeature bits
FEATURE_DUE_DATE = 16
FEATURE_DUE_DATETIME = 32
FEATURE_DESCRIPTION = 64
STATUS_KEY = "todo_status"


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


class TodoSync:
    def __init__(self, db: Database, work: Work, ha: HomeAssistant, clock: Callable[[], datetime]) -> None:
        self.db = db
        self.work = work
        self.ha = ha
        self.clock = clock

    def linked_streams(self) -> list[dict]:
        return [s for s in self.work.streams() if s["todo_entity"]]

    def status(self) -> dict:
        return self.db.kv_get(STATUS_KEY, {}) or {}

    def _set_status(self, entity: str, **fields) -> None:
        all_status = self.status()
        all_status[entity] = {**all_status.get(entity, {}), **fields}
        self.db.kv_set(STATUS_KEY, all_status)

    async def sync_all(self) -> bool:
        changed = False
        for stream in self.linked_streams():
            changed = await self.sync_entity(stream) or changed
        return changed

    async def sync_entity(self, stream: dict) -> bool:
        """Push our waiting changes for this list, then read it. True if anything changed here."""
        entity = stream["todo_entity"]
        pushed = await self.push_pending(entity)
        resp = await self.ha.call_service_response(
            "todo", "get_items", {"entity_id": entity, "status": ["needs_action", "completed"]})
        if resp is None or entity not in resp:
            error = (f"Couldn't read {entity}. Check the list exists in Home Assistant."
                     if self.ha.configured else "Not connected to Home Assistant.")
            self._set_status(entity, ok=False, at=_iso(self.clock()), error=error)
            return pushed
        items = resp[entity].get("items") or []
        changed = self._apply(stream, entity, items)
        if self._waiting(entity):  # an add was linked: send anything queued behind it
            changed = await self.push_pending(entity) or changed
        self._set_status(entity, ok=True, at=_iso(self.clock()), error=None, count=len(items))
        return changed or pushed

    # ----- reading -----

    def _apply(self, stream: dict, entity: str, items: list[dict]) -> bool:
        now = _iso(self.clock())
        baseline_key = f"todo_baseline:{entity}"
        baselined = bool(self.db.kv_get(baseline_key))
        prefix = f"ha_todo:{entity}:"
        seen: set[str] = set()
        changed = False
        with self.db.tx():
            for it in items:
                uid = str(it.get("uid") or "").strip()
                summary = " ".join(str(it.get("summary") or "").split())[:300]
                if not uid or not summary:
                    log.warning("Skipped an item in %s without a uid or summary", entity)
                    continue
                seen.add(uid)
                status = it.get("status") or "needs_action"
                description = it.get("description") or ""
                due = it.get("due")
                row = self.work.item_by_key(prefix + uid)
                if row is None:
                    row = self.db.one(
                        "SELECT * FROM items WHERE key LIKE ? AND source_id IS NULL AND title = ? "
                        "AND status != 'gone' ORDER BY id LIMIT 1", (prefix + "pending-%", summary))
                    if row:  # our own add, now with its uid
                        extra = json.loads(row["extra"] or "{}")
                        extra.pop("push", None)
                        if row["status"] != "open" or (row["description"] or "") != description:
                            extra["push"] = "update"  # changed here while the add was on its way
                        self.db.run("UPDATE items SET key = ?, source_id = ?, source_title = ?, source_description = ?, "
                                    "source_status = ?, source_due = ?, source_seen_at = ?, extra = ? WHERE id = ?",
                                    (prefix + uid, uid, summary, description, status, due, now,
                                     json.dumps(extra), row["id"]))
                        self.work.log("linked", row["id"], {"list": entity})
                        changed = True
                        continue
                    self._insert(stream, entity, uid, summary, description, status, due, now, baselined)
                    changed = True
                    continue
                changed = self._update(row, summary, description, status, due, now) or changed
            # gone from the list: open work left; completed work was cleared, which is fine
            for row in self.db.all("SELECT * FROM items WHERE key LIKE ? AND source_id IS NOT NULL "
                                   "AND status = 'open'", (prefix + "%",)):
                if row["source_id"] not in seen and not json.loads(row["extra"] or "{}").get("push"):
                    self.db.run("UPDATE items SET status = 'gone', updated_at = ? WHERE id = ?", (now, row["id"]))
                    self.work.log("left", row["id"], {"list": entity})
                    changed = True
            if not baselined:
                self.db.kv_set(baseline_key, now)
        return changed

    def _insert(self, stream, entity, uid, summary, description, status, due, now, baselined) -> None:
        done = status == "completed"
        cur = self.db.run(
            "INSERT INTO items (key, source, source_id, kind, title, description, primary_stream_id, due, status, "
            "completed_at, completed_by, created_at, updated_at, source_title, source_description, source_status, "
            "source_due, source_seen_at, extra) VALUES (?, 'ha_todo', ?, 'todo', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "
            "?, ?, ?)",
            (f"ha_todo:{entity}:{uid}", uid, summary, description, stream["id"], due,
             "done" if done else "open", now if done else None, "source" if done else None, now, now,
             summary, description, status, due, now, json.dumps({"todo_entity": entity})))
        self.db.run("INSERT INTO item_streams (item_id, stream_id) VALUES (?, ?)", (cur.lastrowid, stream["id"]))
        self.work.log("baseline" if not baselined else "appeared", cur.lastrowid, {"list": entity})
        if baselined and not done:
            self.work.mark_new(cur.lastrowid)

    def _update(self, row, summary, description, status, due, now) -> bool:
        extra = json.loads(row["extra"] or "{}")
        local_pending = bool(extra.get("push"))
        changes: dict = {}
        if not local_pending:
            if summary != row["source_title"] and summary != row["title"]:
                changes["title"] = summary
            if description != (row["source_description"] or "") and description != row["description"]:
                changes["description"] = description
            if due != row["source_due"] and due != row["due"]:
                changes["due"] = due
        status_changed = status != row["source_status"] and not local_pending
        if changes:
            sets = ", ".join(f"{k} = :{k}" for k in changes)
            self.db.run(f"UPDATE items SET {sets}, updated_at = :now WHERE id = :id",
                        {**changes, "now": now, "id": row["id"]})
            self.work.log("source_changed", row["id"], {"fields": sorted(changes)})
        if status_changed:
            if status == "completed" and row["status"] == "open":
                self.db.run("UPDATE items SET status = 'done', completed_at = ?, completed_by = 'source', "
                            "in_progress = 0, waiting = 0, watching = 0, ongoing = 0, focus_day = NULL, "
                            "updated_at = ? WHERE id = ?", (now, now, row["id"]))
                self.work.log("completed", row["id"], {"by": "source"})
            elif status == "needs_action" and row["status"] in ("done", "gone"):
                self.db.run("UPDATE items SET status = 'open', completed_at = NULL, completed_by = NULL, "
                            "updated_at = ? WHERE id = ?", (now, row["id"]))
                self.work.log("back" if row["status"] == "gone" else "restored", row["id"], {"by": "source"})
        elif row["status"] == "gone" and not extra.get("deleted"):
            # left the list earlier and is back
            self.db.run("UPDATE items SET status = ?, updated_at = ? WHERE id = ?",
                        ("done" if status == "completed" else "open", now, row["id"]))
            self.work.log("back", row["id"], {})
            status_changed = True
        self.db.run("UPDATE items SET source_title = ?, source_description = ?, source_status = ?, source_due = ?, "
                    "source_seen_at = ? WHERE id = ?", (summary, description, status, due, now, row["id"]))
        return bool(changes) or status_changed

    # ----- writing -----

    def _waiting(self, entity: str | None = None) -> list[dict]:
        # Home Assistant's lists are seen by every account, so a Health task never goes to one
        rows = self.db.all("SELECT * FROM items WHERE source = 'ha_todo' AND health = 0 AND json_extract(extra, '$.push') IS NOT NULL")
        if entity:
            rows = [r for r in rows if json.loads(r["extra"] or "{}").get("todo_entity") == entity]
        return rows

    async def _features(self, entity: str) -> int:
        state = await self.ha.get_state(entity)
        try:
            return int((state or {}).get("attributes", {}).get("supported_features") or 0)
        except (TypeError, ValueError):
            return 0

    async def push_pending(self, entity: str | None = None) -> bool:
        rows = self._waiting(entity)
        if not rows:
            return False
        features: dict[str, int] = {}
        sent = False
        for row in rows:
            extra = json.loads(row["extra"] or "{}")
            target = extra.get("todo_entity")
            action = extra.get("push")
            if not target:
                continue
            if target not in features:
                features[target] = await self._features(target)
            feat = features[target]
            ok = False
            if action == "add":
                if row["status"] == "gone":
                    ok = True  # deleted before it was ever sent
                else:
                    data = {"entity_id": target, "item": row["title"]}
                    if row["description"] and feat & FEATURE_DESCRIPTION:
                        data["description"] = row["description"]
                    if row["due"] and feat & (FEATURE_DUE_DATE | FEATURE_DUE_DATETIME):
                        data["due_date"] = due_day(row["due"], self.work.tz).isoformat()
                    ok = await self.ha.call_service("todo", "add_item", data)
                    if ok:
                        # stays unlinked until the next read finds its uid; don't add it twice
                        extra["push"] = None
                        self._save_extra(row["id"], extra)
                        sent = True
                        continue
            elif action == "update" and row["source_id"]:
                data: dict = {"entity_id": target, "item": row["source_id"]}
                if row["title"] != row["source_title"]:
                    data["rename"] = row["title"]
                want = "completed" if row["status"] == "done" else "needs_action"
                if want != row["source_status"]:
                    data["status"] = want
                if feat & FEATURE_DESCRIPTION and (row["description"] or "") != (row["source_description"] or ""):
                    data["description"] = row["description"] or ""
                if feat & (FEATURE_DUE_DATE | FEATURE_DUE_DATETIME) and row["due"] != row["source_due"] and row["due"]:
                    data["due_date"] = due_day(row["due"], self.work.tz).isoformat()
                ok = True if len(data) == 2 else await self.ha.call_service("todo", "update_item", data)
                if ok:
                    self.db.run("UPDATE items SET source_title = ?, source_status = ?, source_description = ?, "
                                "source_due = ? WHERE id = ?",
                                (row["title"], want,
                                 row["description"] if feat & FEATURE_DESCRIPTION else row["source_description"],
                                 row["due"] if feat & (FEATURE_DUE_DATE | FEATURE_DUE_DATETIME) else row["source_due"],
                                 row["id"]))
            elif action == "update":
                continue  # not linked yet: sent once the add has its uid
            elif action == "remove":
                if row["source_id"]:
                    ok = await self.ha.call_service("todo", "remove_item", {"entity_id": target, "item": [row["source_id"]]})
                else:
                    ok = True
            if ok:
                extra["push"] = None
                if action == "remove":
                    extra["removed_remote"] = True
                self._save_extra(row["id"], extra)
                sent = True
            else:
                self._set_status(target, ok=False, at=_iso(self.clock()),
                                 error=f"Couldn't send a change to {target}; trying again shortly.")
        return sent

    def _save_extra(self, item_id: int, extra: dict) -> None:
        extra = {k: v for k, v in extra.items() if v is not None}
        self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), item_id))
