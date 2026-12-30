"""What the screens get (work)
For: turning task rows into what the screens and Home Assistant read.
Remember: serialise is the one place a task's outward shape is decided."""

from __future__ import annotations

from datetime import date
from datetime import timedelta
import json
from .basics import FLAG_MARKERS, _iso, _order_key, app_link, due_day, monday_of, syncs, working_days_between


class ViewsPart:
    def serialise(self, rows: list[dict], seconds: dict[int, int] | None = None,
                  seconds_today: dict[int, int] | None = None) -> list[dict]:
        if not rows:
            return []
        today = self.today()
        working_days = self.settings()["working_days"]
        ids = [r["id"] for r in rows]
        marks = ",".join("?" * len(ids))
        links: dict[int, list[int]] = {}
        for r in self.db.all(
                f"SELECT s.item_id, s.stream_id FROM item_streams s JOIN streams t ON t.id = s.stream_id "
                f"WHERE s.item_id IN ({marks}) ORDER BY t.context, t.sort_order", ids):
            links.setdefault(r["item_id"], []).append(r["stream_id"])
        contexts = {s["id"]: s["context"] for s in self.streams(include_archived=True)}
        from ..links import progress
        connections = self.links.for_items(ids)
        to_get = self.connections.to_get(ids)
        out = []
        for r in rows:
            extra = json.loads(r.get("extra") or "{}")
            streams = links.get(r["id"], [])
            planned = date.fromisoformat(r["planned_day"]) if r["planned_day"] else None
            due_on = due_day(r["due"], self.tz)
            open_ = r["status"] == "open"
            carried = working_days_between(planned, today, working_days) if open_ and planned and planned < today else 0
            this_week = monday_of(today).isoformat()
            out.append({
                "id": r["id"], "key": r["key"], "source": r["source"], "kind": r["kind"],
                "title": r["title"], "description": r["description"],
                **(opens := app_link(r)),
                "syncs": syncs(r, extra, opens["link_app"]),
                "importance": r["importance"], "streams": streams, "primary_stream_id": r["primary_stream_id"],
                "contexts": sorted({contexts[s] for s in streams if s in contexts}),
                "planned_day": r["planned_day"], "planned_week": r["planned_week"], "due": r["due"],
                "planned_time": r.get("planned_time"), "estimate": r.get("estimate"),
                "repeat": extra.get("repeat"), "phone": bool(extra.get("phone")), "checklist": extra.get("checklist") or [], "fields": extra.get("fields") or {}, "source_estimate": extra.get("estimate"), "source_estimate_from": extra.get("estimate_from"),
                "remind_at": r["remind_at"],
                "focus": r["focus_day"] == today.isoformat(),
                **{m: bool(r[m]) for m in FLAG_MARKERS},
                "weight": r["weight"], "status": r["status"], "completed_at": r["completed_at"],
                "completed_by": r["completed_by"], "inbox": r["inbox"], "inbox_after": r["inbox_after"], "created_at": r["created_at"], "updated_at": r["updated_at"],
                "carried": carried,
                "today": open_ and (
                    (planned is not None and planned <= today) or r["focus_day"] == today.isoformat()
                    or (due_on is not None and due_on <= today)
                    or (r["planned_week"] is not None and r["planned_week"] < this_week)),
                "overdue": open_ and due_on is not None and due_on < today,
                "todo_entity": extra.get("todo_entity"), "syncing": bool(extra.get("push")),
                "email_from": extra.get("from"), "email_received": extra.get("received"),
                "source_status": extra.get("status") if r["source"] == "asana" else None,
                "source_score": extra.get("score") if r["source"] == "asana" else None,
                "source_score_field": extra.get("score_field") if r["source"] == "asana" else None,
                "source_rank": r.get("source_rank") if r["source"] == "asana" else None,
                "source_fields": extra.get("fields") or {}, "source_projects": extra.get("projects") or [],
                "source_notes": extra.get("notes") or [], "source_depends_on": extra.get("depends_on") or [],
                "source_needed_for": extra.get("needed_for") or [], "source_updated_at": r.get("source_updated_at"),
                "seconds": (seconds or {}).get(r["id"], 0), "seconds_today": (seconds_today or {}).get(r["id"], 0),
                "thing_id": r.get("thing_id"),
                "health": bool(r.get("health")),
                "connections": connections.get(r["id"], []),
                "subtask_progress": progress(connections.get(r["id"], [])),
                "to_get": to_get.get(r["id"], []),
                "all_got": self.connections.all_got(r["id"], to_get.get(r["id"], [])),
            })
        return out

    def items_for_state(self, seconds: dict[int, int], seconds_today: dict[int, int]) -> list[dict]:
        since = _iso(self.clock() - timedelta(days=7))
        rows = self.db.all("SELECT * FROM items WHERE status = 'open' OR (status = 'done' AND completed_at >= ?)",
                           (since,))
        rows.sort(key=_order_key)
        return self.serialise(rows, seconds, seconds_today)

    def archived(self) -> list[dict]:
        rows = self.db.all("SELECT * FROM items WHERE status = 'archived' ORDER BY updated_at DESC LIMIT 200")
        return self.serialise(rows)
