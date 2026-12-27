"""One Asana task (asana_sync)
For: making or updating the Stimworld task for one Asana task.
Remember: this is the one place an Asana task's fields are copied into its Stimworld task."""

from __future__ import annotations

from typing import Any
import json
from .config import MARKERS
from .fields import _refs, estimate, field_text, first_dropdown, first_number, marker_for, task_notes


class UpsertPart:
    def _upsert(self, t: dict, cfg: dict, sel: dict, now: str, baseline: bool, parent: dict | None = None,
                rank: float | None = None) -> bool:
        """Add or update the item for one task. parent: the chosen task this is a subtask of (it
        comes in with it, in its stream)."""
        gid = t["gid"]
        title = self._title(t, sel, with_parent=parent is not None)
        score_field, s = first_number(t, cfg)
        status = first_dropdown(t, cfg)
        marker = marker_for(t, cfg)
        rank = sel["rank"].get(gid) if parent is None else rank
        projects = [(m.get("project") or {}).get("name") for m in (parent or t).get("memberships") or []
                    if (m.get("project") or {}).get("name")]
        meta = {"status": status, "score": s, "score_field": score_field, "projects": projects,
                "fields": {n: field_text(t, n) for n in cfg["show_fields"] if field_text(t, n)},
                "notes": task_notes(t, cfg),
                "estimate": estimate(t)[0], "estimate_from": estimate(t)[1],
                "depends_on": [self._ref_info(d, cfg, self._refs, self._ids) for d in _refs(t.get("dependencies"))],
                "needed_for": [self._ref_info(d, cfg, self._refs, self._ids) for d in _refs(t.get("dependents"))],
                "why": sel["reasons"].get(gid, []) or (["subtask"] if parent else [])}
        due = t.get("due_at") or t.get("due_on")
        importance = self._importance(s, cfg)
        key = f"asana:task:{gid}"
        row = self.work.item_by_key(key)
        if row is None:
            stream = self._stream(parent or t, cfg)
            cur = self.db.run(
                "INSERT INTO items (key, source, source_id, kind, title, link, importance, primary_stream_id, due, "
                "in_progress, waiting, watching, ongoing, created_at, updated_at, source_title, source_status, source_due, "
                "source_seen_at, source_rank, source_updated_at, extra) "
                "VALUES (?, 'asana', ?, 'task', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (key, gid, title, t.get("permalink_url"), importance, stream["id"] if stream else None, due,
                 int(marker == "in_progress"), int(marker == "waiting"), int(marker == "watching"), int(marker == "ongoing"),
                 now, now, title, "open", due, now, rank, t.get("modified_at"),
                 json.dumps({**meta, "auto_importance": importance, "marker": marker})))
            if stream:
                self.db.run("INSERT INTO item_streams (item_id, stream_id) VALUES (?, ?)", (cur.lastrowid, stream["id"]))
            self.work.log("baseline" if baseline else "appeared", cur.lastrowid, {"source": "asana"})
            if not baseline and not t.get("completed"):
                self.work.mark_new(cur.lastrowid)
            if t.get("completed"):  # a subtask already done: here as done, for its parent's progress
                self.db.run("UPDATE items SET status = 'done', completed_at = ?, completed_by = 'source', in_progress = 0, "
                            "waiting = 0, watching = 0, ongoing = 0 WHERE id = ?",
                            (t.get("completed_at") or now, cur.lastrowid))
            return True
        extra = json.loads(row["extra"] or "{}")
        if extra.get("deleted") or row["status"] == "archived":
            return False  # hidden here on purpose
        if extra.get("push"):
            return False  # our change is on its way
        changes: dict[str, Any] = {}
        if title != row["source_title"] and row["title"] == row["source_title"]:
            changes["title"] = title  # follows Asana unless you renamed it here
        if due != row["source_due"] and row["due"] == row["source_due"]:
            changes["due"] = due
        if row["importance"] == extra.get("auto_importance", "normal") and importance != row["importance"]:
            changes["importance"] = importance  # follows the score unless you set it here
        # A field change in Asana sets the marker it maps to (and clears the one it set before).
        if marker != extra.get("marker"):
            old_marker = extra.get("marker")
            if old_marker in MARKERS:
                changes[old_marker] = 0
            if marker in MARKERS:
                changes[marker] = 1
            extra["marker"] = marker
        if row["status"] == "gone":
            changes["status"] = "open"
        if t.get("completed"):
            for m in MARKERS:
                changes.pop(m, None)  # done: no markers
        reopened = row["status"] == "done" and row["completed_by"] == "source" and not t.get("completed")
        if reopened:
            changes.update({"status": "open", "completed_at": None, "completed_by": None})
        if row["status"] == "open" and t.get("completed"):
            self._done_in_asana(row["id"], now)  # a subtask ticked off in Asana
            row = {**row, "status": "done"}
        new_extra = {**extra, **meta, "auto_importance": importance, "marker": marker}
        moved = bool(changes)
        changes.update({"source_rank": rank, "source_updated_at": t.get("modified_at"), "source_title": title,
                        "source_due": due, "source_seen_at": now, "link": t.get("permalink_url") or row["link"],
                        "extra": json.dumps(new_extra)})
        sets = ", ".join(f"{k} = :{k}" for k in changes)
        self.db.run(f"UPDATE items SET {sets}{', updated_at = :now' if moved else ''} WHERE id = :id",
                    {**changes, "now": now, "id": row["id"]})
        if reopened:
            self.work.links.after_reopen(row["id"])
        if row["status"] == "gone":
            self.work.log("back", row["id"], {"source": "asana"})
        elif moved:
            self.work.log("source_changed", row["id"], {"fields": sorted(k for k in changes if k in ("title", "due", "importance"))})
        return moved or new_extra != extra
