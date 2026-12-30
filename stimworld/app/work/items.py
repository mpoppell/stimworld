"""Tasks (work)
For: finding, making and changing tasks, and their markers.
Remember: titles change and keys don't; every change is one transaction with its activity row."""

from __future__ import annotations

from datetime import date
from typing import Any
import json
from ..db import Conflict
from .basics import FLAG_MARKERS, IMPORTANCE, ITEM_EDITABLE, ValidationError, _date, _datetime, _hhmm, _iso, _minutes, _one_line, monday_of, safe_link


class ItemsPart:
    def item(self, item_id: int) -> dict:
        return self.serialise([self._raw(item_id)])[0]

    def item_by_key(self, key: str) -> dict | None:
        return self.db.one("SELECT * FROM items WHERE key = ?", (key,))

    def find_open_by_key(self, ha_key: str) -> list[int]:
        """Open tasks Home Assistant added with this key (one per appliance, say), oldest first."""
        rows = self.db.all("SELECT id FROM items WHERE status = 'open' AND json_extract(extra, '$.ha_key') = ? ORDER BY id",
                           (ha_key,))
        return [r["id"] for r in rows]

    def create_item(self, data: dict, source: str = "local") -> dict:
        title = _one_line(data.get("title"))
        if not title:
            raise ValidationError("Give the task a title")
        stream_ids = self._resolve_streams(data.get("streams"))
        primary = self.find_stream(data.get("primary_stream")) if data.get("primary_stream") else None
        if primary and primary["id"] not in stream_ids:
            stream_ids.insert(0, primary["id"])
        if not stream_ids:
            ctx = data.get("context") if data.get("context") in ("home", "work") else None
            fallback = self.find_stream(self.settings()["default_stream"].get(ctx or "home"))
            if fallback:
                stream_ids = [fallback["id"]]
        primary_id = primary["id"] if primary else (stream_ids[0] if stream_ids else None)
        importance = data.get("importance") or "normal"
        if importance not in IMPORTANCE:
            raise ValidationError("Importance is critical, high, normal or low")
        now = _iso(self.clock())
        today = self.today().isoformat()
        linked = self.db.one("SELECT todo_entity FROM streams WHERE id = ?", (primary_id,)) if primary_id else None
        todo_entity = linked["todo_entity"] if linked and source == "local" else None
        with self.db.tx():
            cur = self.db.run(
                "INSERT INTO items (key, source, kind, title, description, link, importance, primary_stream_id, "
                "planned_day, planned_week, remind_at, focus_day, created_at, updated_at, extra) "
                "VALUES ('pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                ("ha_todo" if todo_entity else source, "todo" if todo_entity else "task", title,
                 str(data.get("description") or "")[:20000], safe_link(data.get("link")), importance, primary_id,
                 _date(data.get("planned_day"), "Planned day"), _date(data.get("planned_week"), "Planned week"),
                 _datetime(data.get("remind_at"), "Reminder", self.tz),
                 today if data.get("focus") else None, now, now,
                 json.dumps({**({"todo_entity": todo_entity, "push": "add"} if todo_entity else {}),
                             **({"ha_key": str(data["ha_key"])[:200]} if data.get("ha_key") else {})})))
            item_id = cur.lastrowid
            key = f"ha_todo:{todo_entity}:pending-{item_id}" if todo_entity else f"local:task:{item_id}"
            self.db.run("UPDATE items SET key = ? WHERE id = ?", (key, item_id))
            self._set_streams(item_id, stream_ids)
            if data.get("focus") and not data.get("planned_day"):
                self.db.run("UPDATE items SET planned_day = ? WHERE id = ?", (today, item_id))
            if data.get("estimate") or data.get("planned_time"):
                at = _hhmm(data.get("planned_time"))
                self.db.run("UPDATE items SET estimate = ?, planned_time = ?, planned_day = COALESCE(planned_day, ?) WHERE id = ?",
                            (_minutes(data.get("estimate")), at, today if at else None, item_id))
            for marker in FLAG_MARKERS:
                if data.get(marker):
                    self.db.run(f"UPDATE items SET {marker} = 1 WHERE id = ?", (item_id,))
            self.log("created", item_id, {"title": title})
        return self.item(item_id)

    def update_item(self, item_id: int, data: dict) -> dict:
        row = self._raw(item_id)
        expected = data.pop("expected", None) or {}
        for field, old in expected.items():
            if field in ITEM_EDITABLE and (row.get(field) or "") != (old or ""):
                raise Conflict(f"The {field.replace('_', ' ')} was changed somewhere else. Your text is kept; "
                               "reload to see the other change.")
        if "repeat" in data:
            self.set_repeat(item_id, data.pop("repeat"))  # in extra (work/repeats)
            row = self._raw(item_id)
        if "checklist" in data:
            self.set_checklist(item_id, data.pop("checklist"))  # in extra (work/checklist)
        if "fields" in data:
            self.set_field_values(item_id, data.pop("fields"))  # in extra (work/task_fields)
            row = self._raw(item_id)
        if "phone" in data:  # "Send to my phone": in extra, read by the notification router (engine/routing)
            extra = json.loads(row["extra"] or "{}")
            extra["phone"] = bool(data.pop("phone"))
            self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), item_id))
            row = self._raw(item_id)
        changes: dict[str, Any] = {}
        for field in ITEM_EDITABLE:
            if field not in data:
                continue
            value = data[field]
            if field == "title":
                value = _one_line(value)
                if not value:
                    raise ValidationError("Give the task a title")
            elif field == "description":
                value = str(value or "")[:20000]
            elif field == "link":
                value = safe_link(value)
            elif field == "importance":
                if value not in IMPORTANCE:
                    raise ValidationError("Importance is critical, high, normal or low")
            elif field in ("planned_day", "planned_week"):
                value = _date(value, "Planned day")
                if field == "planned_week" and value:
                    value = monday_of(date.fromisoformat(value)).isoformat()
            elif field == "due":
                value = str(value)[:25] if value else None
            elif field == "remind_at":
                value = _datetime(value, "Reminder", self.tz)
            elif field == "planned_time":
                value = _hhmm(value)
            elif field == "estimate":
                value = _minutes(value)
            if value != row[field]:
                changes[field] = value
        if "planned_day" in changes:
            self.log("replanned", item_id, {"from": row["planned_day"], "to": changes["planned_day"]})  # for the week's replay (app/replay)
        if "planned_day" in changes and changes["planned_day"]:
            changes["planned_week"] = None
        if changes.get("planned_day") or changes.get("planned_week"):
            changes["inbox"], changes["inbox_after"] = None, None  # decided: out of the inbox
        if "planned_day" in changes and "planned_time" not in data:
            changes["planned_time"] = None  # moved to another day: its time there isn't planned yet
        if changes.get("planned_time") and not (changes.get("planned_day") or row["planned_day"]):
            changes["planned_day"] = self.today().isoformat()  # a time with no day means today
            changes["planned_week"] = None
        if "remind_at" in changes:
            changes["reminded_at"] = None
        streams = None
        if "streams" in data:
            streams = self._resolve_streams(data["streams"])
            if not streams:
                raise ValidationError("Keep at least one stream")
        primary = None
        if data.get("primary_stream"):
            p = self.find_stream(data["primary_stream"])
            if not p:
                raise ValidationError("No such stream")
            primary = p["id"]
        current_streams = self.stream_ids(item_id)
        new_streams = streams if streams is not None else current_streams
        if primary and primary not in new_streams:
            new_streams = [primary, *new_streams]
        if primary is None:
            primary = row["primary_stream_id"] if row["primary_stream_id"] in new_streams else (new_streams[0] if new_streams else None)
        if primary != row["primary_stream_id"]:
            changes["primary_stream_id"] = primary
        if not changes and new_streams == current_streams:
            return self.item(item_id)
        with self.db.tx():
            if changes:
                extra = json.loads(row["extra"] or "{}")
                if row["source"] == "ha_todo" and {"title", "description", "due"} & set(changes):
                    extra["push"] = extra.get("push") or "update"
                    changes["extra"] = json.dumps(extra)
                sets = ", ".join(f"{k} = :{k}" for k in changes)
                self.db.run(f"UPDATE items SET {sets}, updated_at = :now WHERE id = :id",
                            {**changes, "now": _iso(self.clock()), "id": item_id})
            if new_streams != current_streams:
                self._set_streams(item_id, new_streams)
            self.log("changed", item_id, {"fields": sorted(set(changes) - {"extra"})
                                          + (["streams"] if new_streams != current_streams else [])})
        return self.item(item_id)

    def set_markers(self, item_id: int, data: dict) -> dict:
        row = self._raw(item_id)
        today = self.today().isoformat()
        changes: dict[str, Any] = {}
        if "focus" in data:
            want = bool(data["focus"])
            if want and row["focus_day"] != today:
                cap = self.settings()["focus_cap"]
                if cap:
                    count = self.db.one("SELECT COUNT(*) AS n FROM items WHERE focus_day = ? AND status = 'open'",
                                        (today,))["n"]
                    if count >= cap:
                        raise ValidationError(f"You already have {count} focus items today (the cap is {cap})")
                changes["focus_day"] = today
                if not row["planned_day"] or row["planned_day"] < today:
                    changes["planned_day"] = today  # Focus on unscheduled work plans it for today
            elif not want and row["focus_day"]:
                changes["focus_day"] = None
        for marker in FLAG_MARKERS:
            if marker in data and int(bool(data[marker])) != row[marker]:
                changes[marker] = int(bool(data[marker]))
        if not changes:
            return self.item(item_id)
        with self.db.tx():
            sets = ", ".join(f"{k} = :{k}" for k in changes)
            self.db.run(f"UPDATE items SET {sets}, updated_at = :now WHERE id = :id",
                        {**changes, "now": _iso(self.clock()), "id": item_id})
            self.log("markers", item_id, {k: v for k, v in changes.items() if k != "planned_day"})
        return self.item(item_id)
