"""Streams, items, markers, ordering and undo.

Every action is one transaction that also writes an activity row. Items keep their key for
life: titles change, keys don't. Stream, importance and time logged are separate things.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta
from typing import Any, Callable

from .context import CONTEXTS
from .db import Conflict, Database, NotFound
from .timer import DEFAULT_POMODORO

IMPORTANCE = ("critical", "high", "normal", "low")
IMPORTANCE_RANK = {name: i for i, name in enumerate(IMPORTANCE)}
MARKERS = ("focus", "in_progress", "waiting", "watching", "ongoing")
FLAG_MARKERS = ("in_progress", "waiting", "watching", "ongoing")
SETTINGS_KEY = "settings"

DEFAULT_SETTINGS: dict[str, Any] = {
    "working_days": [0, 1, 2, 3, 4],
    "work_start": "09:00",
    "work_end": "17:00",
    "holiday_calendar": "calendar.holidays_in_australia",
    "presence_entity": "person.pops",
    "work_zone_name": "Work",
    "wfh_context": "both",
    "pomodoro": dict(DEFAULT_POMODORO),
    "timer_limit_hours": 4,
    "notify_targets": [],
    "notify_pomodoro": True,
    "notify_reminders": True,
    "undo_minutes": 10,
    "focus_cap": 0,
    "default_stream": {"home": "chores", "work": "admin-meetings"},
    "email_stream": {"gmail": "life-admin", "outlook": "admin-meetings"},
    "email_done_archive": True,
    "gmail_bridge_url": "",
    "asana": {},
    "calendars": {"calendar.wrk": "work", "calendar.pops": "home"},  # calendar -> home, work or off
}
# Sources whose items are kept in step both ways: completing here changes them there.
TWO_WAY = ("ha_todo", "gmail", "asana")
# Sources where deleting a task here removes it there too (Asana: deleting only hides it here).
REMOVE_THERE = ("ha_todo", "gmail")

DEFAULT_STREAMS = [
    ("chores", "Chores", "home", "#b07a3a", None),
    ("shopping", "Shopping", "home", "#3f8f5f", "todo.shopping_list"),
    ("homelab", "Homelab", "home", "#4a6fa5", "todo.haos_list"),
    ("home-projects", "Home projects", "home", "#a0522d", None),
    ("life-admin", "Life admin", "home", "#7a6a9a", None),
    ("personal", "Personal", "home", "#c0577a", None),
    ("projects", "Projects", "work", "#2c7da0", None),
    ("development", "Development", "work", "#5b8c3a", None),
    ("design", "Design", "work", "#b5651d", None),
    ("support-bau", "Support & BAU", "work", "#a63d40", None),
    ("admin-meetings", "Admin & meetings", "work", "#6c757d", None),
]

ITEM_EDITABLE = ("title", "description", "link", "importance", "planned_day", "planned_week", "remind_at", "due",
                 "planned_time", "estimate")
UNDO_COLUMNS = ("status", "completed_at", "completed_by", "focus_day", "in_progress", "waiting", "watching",
                "ongoing", "extra", "planned_day", "planned_week", "planned_time")
ESTIMATES = (5, 600)  # minutes a task can be estimated at


class ValidationError(Exception):
    """Something the user can fix."""


def slug(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "stream"


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def _date(text: Any, field: str) -> str | None:
    if text in (None, ""):
        return None
    try:
        return date.fromisoformat(str(text)[:10]).isoformat()
    except ValueError:
        raise ValidationError(f"{field} must be a date") from None


APP_LINE = re.compile(r"^Open in ([^:\n]{1,40}): (/[^\s]*|https?://[^\s]+)\s*$", re.M)


def app_link(r: dict) -> dict:
    """The item's link, and the app it opens. A to-do item an app put on a list (Wellbeing, say) can
    end its description with "Open in Wellbeing: /hassio/ingress/…": that's its link, and the app's
    name says it can be closed from the row (the app hears about it)."""
    if r.get("link"):
        return {"link": r["link"], "link_app": None}
    if r.get("source") == "ha_todo" and r.get("description"):
        m = APP_LINE.search(r["description"])
        if m:
            return {"link": m.group(2), "link_app": m.group(1).strip()}
    return {"link": None, "link_app": None}


FROM_APP = re.compile(r"\bFrom ([A-Z][\w ]{0,30}?)\.", re.M)


def _list_name(entity: str | None) -> str:
    """todo.health -> Health: the to-do list's name, near enough, without asking Home Assistant."""
    name = (entity or "").split(".", 1)[-1].replace("_", " ").strip()
    return name[:1].upper() + name[1:] if name else "a to-do"


def syncs(r: dict, extra: dict, link_app: str | None) -> list[dict]:
    """The apps this task keeps in step with, for "Syncs:" under its title. Each: app, what goes
    across, and how: "auto" (saved and sent as you edit), "manual" (sent with Sync to …, Ctrl+S),
    or "in" (it came from there and nothing goes back)."""
    out: list[dict] = []
    source = r.get("source")
    entity = extra.get("todo_entity")
    if entity:
        out.append({"app": "Home Assistant", "how": "auto", "fields": ["title", "description"],
                    "what": f"On the {_list_name(entity)} to-do list: the title, notes, due date and ticking it off "
                            "sync both ways, as you edit."})
    if source == "ha_todo":
        app = link_app
        if not app:
            m = FROM_APP.search(r.get("description") or "")
            app = m.group(1).strip() if m else None
        if app and app.lower() != "home assistant":
            out.append({"app": app, "how": "auto", "fields": [],
                        "what": f"{app} put it on the list. Ticking it off here tells {app} (for a dose: logged as taken)."})
    if source == "asana":
        out.append({"app": "Asana", "how": "manual", "fields": ["title", "source_notes"],
                    "what": "The title and Asana's own fields below go to Asana with Sync to Asana (Ctrl+S). Completing, "
                            "restoring, subtasks and dependencies go straight away. Notes here stay in Stimworld."})
    if source == "gmail":
        out.append({"app": "Gmail", "how": "auto", "fields": [],
                    "what": "Completing or deleting it unstars the email; restoring stars it again."})
    if source == "outlook":
        out.append({"app": "Outlook", "how": "in", "fields": [],
                    "what": "Came from a flagged Outlook email. Nothing goes back to Outlook yet."})
    return out


def _hhmm(text: Any) -> str | None:
    """A time of day, "09:30", or None."""
    if text in (None, ""):
        return None
    m = re.fullmatch(r"([01]?\d|2[0-3]):([0-5]\d)", str(text).strip())
    if not m:
        raise ValidationError("Time must look like 09:30")
    return f"{int(m.group(1)):02d}:{m.group(2)}"


def _minutes(value: Any) -> int | None:
    if value in (None, ""):
        return None
    try:
        n = int(round(float(value)))
    except (TypeError, ValueError):
        raise ValidationError("An estimate is a number of minutes") from None
    if not ESTIMATES[0] <= n <= ESTIMATES[1]:
        raise ValidationError("Estimate between 5 minutes and 10 hours")
    return n


def _datetime(text: Any, field: str, tz) -> str | None:
    if text in (None, ""):
        return None
    try:
        dt = datetime.fromisoformat(str(text))
    except ValueError:
        raise ValidationError(f"{field} must be a date and time") from None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=tz)
    return _iso(dt)


def due_day(due: str | None, tz) -> date | None:
    """The local day something is due. A time with an offset (Asana's due_at is UTC) is moved to
    this timezone first: 22:15 UTC on the 8th is 9:15am on the 9th in Melbourne."""
    if not due:
        return None
    if len(due) > 10:
        try:
            moment = datetime.fromisoformat(due.replace("Z", "+00:00"))
        except ValueError:
            return date.fromisoformat(due[:10])
        if moment.tzinfo is not None and tz is not None:
            return moment.astimezone(tz).date()
        return moment.date()
    return date.fromisoformat(due)


def working_days_between(start: date, end: date, working_days: list[int]) -> int:
    """Working days after start up to and including end."""
    if end <= start:
        return 0
    days = 0
    d = start + timedelta(days=1)
    while d <= end and days < 400:
        if d.weekday() in working_days:
            days += 1
        d += timedelta(days=1)
    return days


def monday_of(d: date) -> date:
    return d - timedelta(days=d.weekday())


WEEKDAYS = {"mon": 0, "monday": 0, "tue": 1, "tues": 1, "tuesday": 1, "wed": 2, "wednesday": 2,
            "thu": 3, "thur": 3, "thurs": 3, "thursday": 3, "fri": 4, "friday": 4,
            "sat": 5, "saturday": 5, "sun": 6, "sunday": 6}


class Work:
    def __init__(self, db: Database, clock: Callable[[], datetime]) -> None:
        from .links import Links
        self.db = db
        self.clock = clock
        from .connections import Connections
        from .meetings import Meetings
        self.connections = Connections(self)
        self.meetings = Meetings(self)
        self.links = Links(self)

    def _now_iso(self) -> str:
        return _iso(self.clock())

    @property
    def tz(self):
        return self.clock().tzinfo

    def today(self) -> date:
        return self.clock().date()

    # ----- settings -----

    def settings(self) -> dict:
        saved = self.db.kv_get(SETTINGS_KEY, {}) or {}
        merged = {**DEFAULT_SETTINGS, **saved}
        merged["pomodoro"] = {**DEFAULT_POMODORO, **(saved.get("pomodoro") or {})}
        merged["default_stream"] = {**DEFAULT_SETTINGS["default_stream"], **(saved.get("default_stream") or {})}
        merged["email_stream"] = {**DEFAULT_SETTINGS["email_stream"], **(saved.get("email_stream") or {})}
        return merged

    def update_settings(self, changes: dict) -> dict:
        current = self.settings()
        clean: dict[str, Any] = {}
        for key, value in (changes or {}).items():
            if key not in DEFAULT_SETTINGS:
                continue
            if key == "working_days":
                days = sorted({int(d) for d in value if 0 <= int(d) <= 6})
                clean[key] = days
            elif key in ("work_start", "work_end"):
                if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(value or "")):
                    raise ValidationError("Times look like 09:00")
                clean[key] = str(value)
            elif key == "wfh_context":
                if value not in CONTEXTS:
                    raise ValidationError("Working from home shows Home, Work or Both")
                clean[key] = value
            elif key == "pomodoro":
                pomo = {**current["pomodoro"]}
                for k in ("focus", "short_break", "long_break", "rounds"):
                    if k in value:
                        n = int(value[k])
                        top = 12 if k == "rounds" else 240
                        if not 1 <= n <= top:
                            raise ValidationError(f"{k.replace('_', ' ').capitalize()} must be 1 to {top}")
                        pomo[k] = n
                for k in ("auto_start_breaks", "auto_start_focus"):
                    if k in value:
                        pomo[k] = bool(value[k])
                clean[key] = pomo
            elif key == "notify_targets":
                clean[key] = [str(t) for t in value if str(t).startswith("notify.")]
            elif key == "asana":
                from .asana_sync import clean_config
                clean[key] = clean_config(current.get("asana") or {}, value or {})
            elif key == "gmail_bridge_url":
                from .gmail_bridge import valid_url
                url = str(value or "").strip()
                if url and not valid_url(url):
                    raise ValidationError("That isn't a web app address. It looks like "
                                          "https://script.google.com/macros/s/…/exec")
                clean[key] = url
            elif key == "email_stream":
                clean[key] = {**current["email_stream"],
                              **{c: str(v) for c, v in (value or {}).items() if c in ("gmail", "outlook") and v}}
            elif key in ("notify_pomodoro", "notify_reminders", "email_done_archive"):
                clean[key] = bool(value)
            elif key in ("undo_minutes", "focus_cap", "timer_limit_hours"):
                n = float(value) if key == "timer_limit_hours" else int(value)
                if n < 0 or n > 600:
                    raise ValidationError(f"{key.replace('_', ' ').capitalize()} is out of range")
                clean[key] = n
            elif key == "default_stream":
                clean[key] = {**current["default_stream"],
                              **{c: str(v) for c, v in (value or {}).items() if c in ("home", "work") and v}}
            elif key in ("holiday_calendar", "presence_entity", "work_zone_name"):
                clean[key] = str(value).strip() or None
            elif key == "calendars":
                if not isinstance(value, dict):
                    raise ValidationError("Calendars are a list of calendar: home, work or off")
                cals = {}
                for cal, ctx in value.items():
                    cal = str(cal).strip()
                    if not cal.startswith("calendar.") or ctx not in ("home", "work", "off"):
                        raise ValidationError("Each calendar is Home, Work or Off")
                    cals[cal] = ctx
                clean[key] = cals
        with self.db.tx():
            saved = self.db.kv_get(SETTINGS_KEY, {}) or {}
            saved.update(clean)
            self.db.kv_set(SETTINGS_KEY, saved)
            self.log("settings_changed", None, {"keys": sorted(clean)})
        return self.settings()

    # ----- activity and undo -----

    def log(self, kind: str, item_id: int | None, data: dict | None = None) -> None:
        self.db.run("INSERT INTO activity (at, kind, item_id, data) VALUES (?, ?, ?, ?)",
                    (_iso(self.clock()), kind, item_id, json.dumps(data or {})))

    def _save_undo(self, label: str, item_id: int, before: dict, streams: list[int] | None = None) -> None:
        snap = {k: before[k] for k in UNDO_COLUMNS}
        self.db.run("UPDATE undo SET used = 1 WHERE used = 0")
        self.db.run("INSERT INTO undo (at, label, data) VALUES (?, ?, ?)",
                    (_iso(self.clock()), label, json.dumps({"item_id": item_id, "before": snap, "streams": streams})))

    def pending_undo(self) -> dict | None:
        minutes = self.settings()["undo_minutes"]
        row = self.db.one("SELECT * FROM undo WHERE used = 0 ORDER BY id DESC LIMIT 1")
        if not row or not minutes:
            return None
        expires = datetime.fromisoformat(row["at"]) + timedelta(minutes=minutes)
        if expires <= self.clock():
            return None
        return {"id": row["id"], "label": row["label"], "at": row["at"], "expires_at": _iso(expires)}

    def undo(self) -> dict:
        pending = self.pending_undo()
        if not pending:
            raise ValidationError("Nothing to undo")
        with self.db.tx():
            row = self.db.one("SELECT * FROM undo WHERE id = ?", (pending["id"],))
            data = json.loads(row["data"])
            before = dict(data["before"])
            current = self._raw(data["item_id"])
            if current["source"] == "ha_todo":
                # put the to-do list back in step too
                now_extra = json.loads(current["extra"] or "{}")
                extra = json.loads(before.get("extra") or "{}")
                extra["todo_entity"] = now_extra.get("todo_entity") or extra.get("todo_entity")
                if now_extra.get("removed_remote") or (now_extra.get("push") == "add" and not current["source_id"]):
                    extra["push"] = "add"
                    self.db.run("UPDATE items SET source_id = NULL, key = ? WHERE id = ?",
                                (f"ha_todo:{extra['todo_entity']}:pending-{current['id']}", current["id"]))
                elif current["source_id"]:
                    extra["push"] = "update"
                else:
                    extra["push"] = now_extra.get("push")
                before["extra"] = json.dumps({k: v for k, v in extra.items() if v is not None})
            elif current["source"] in ("gmail", "asana"):
                extra = json.loads(before.get("extra") or "{}")
                extra["push"] = "update"  # star it again (or unstar), to match
                before["extra"] = json.dumps(extra)
            sets = ", ".join(f"{k} = :{k}" for k in before)
            self.db.run(f"UPDATE items SET {sets}, updated_at = :now WHERE id = :id",
                        {**before, "now": _iso(self.clock()), "id": data["item_id"]})
            if data.get("streams") is not None:
                self._set_streams(data["item_id"], data["streams"])
            if current["status"] != "open" and before.get("status") == "open":
                self.links.after_reopen(data["item_id"])  # what depends on it waits again
            self.db.run("UPDATE undo SET used = 1 WHERE id = ?", (row["id"],))
            self.log("undone", data["item_id"], {"label": row["label"]})
        return {"label": row["label"], "item": self.item(data["item_id"])}

    # ----- streams -----

    def seed(self) -> None:
        """Starting streams, the first time only. Rename or archive them in Settings."""
        if self.db.one("SELECT 1 FROM streams LIMIT 1"):
            return
        now = _iso(self.clock())
        with self.db.tx():
            for i, (key, name, ctx, color, todo) in enumerate(DEFAULT_STREAMS):
                self.db.run("INSERT INTO streams (key, name, context, color, sort_order, todo_entity, created_at) "
                            "VALUES (?, ?, ?, ?, ?, ?, ?)", (key, name, ctx, color, i, todo, now))

    def streams(self, include_archived: bool = False) -> list[dict]:
        sql = "SELECT * FROM streams" + ("" if include_archived else " WHERE archived = 0")
        return self.db.all(sql + " ORDER BY context, sort_order, id")

    def stream(self, stream_id: int) -> dict:
        row = self.db.one("SELECT * FROM streams WHERE id = ?", (stream_id,))
        if not row:
            raise NotFound("No such stream")
        return row

    def find_stream(self, ref: Any) -> dict | None:
        if ref in (None, ""):
            return None
        rows = self.streams(include_archived=True)
        text = str(ref).strip().lower()
        for row in rows:
            if str(row["id"]) == text or row["key"] == text or row["name"].lower() == text:
                return row
        squashed = re.sub(r"[^a-z0-9]", "", text)
        for row in rows:
            if not row["archived"] and (re.sub(r"[^a-z0-9]", "", row["name"].lower()).startswith(squashed)
                                        or row["key"].replace("-", "").startswith(squashed)):
                return row
        return None

    def create_stream(self, data: dict) -> dict:
        name = str(data.get("name") or "").strip()
        if not name:
            raise ValidationError("Give the stream a name")
        ctx = data.get("context")
        if ctx not in ("home", "work"):
            raise ValidationError("A stream belongs to Home or Work")
        key = base = slug(name)
        n = 2
        while self.db.one("SELECT 1 FROM streams WHERE key = ?", (key,)):
            key = f"{base}-{n}"
            n += 1
        top = self.db.one("SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM streams WHERE context = ?", (ctx,))["n"]
        with self.db.tx():
            cur = self.db.run(
                "INSERT INTO streams (key, name, context, color, sort_order, todo_entity, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (key, name[:60], ctx, _colour(data.get("color")), top,
                 _todo_entity(data.get("todo_entity")), _iso(self.clock())))
            self.log("stream_created", None, {"stream": key})
        return self.stream(cur.lastrowid)

    def update_stream(self, stream_id: int, data: dict) -> dict:
        row = self.stream(stream_id)
        changes: dict[str, Any] = {}
        if "name" in data:
            name = str(data["name"] or "").strip()
            if not name:
                raise ValidationError("Give the stream a name")
            changes["name"] = name[:60]
        if "context" in data:
            if data["context"] not in ("home", "work"):
                raise ValidationError("A stream belongs to Home or Work")
            changes["context"] = data["context"]
        if "color" in data:
            changes["color"] = _colour(data["color"])
        if "archived" in data:
            changes["archived"] = 1 if data["archived"] else 0
        if "todo_entity" in data:
            entity = _todo_entity(data["todo_entity"])
            if entity:
                other = self.db.one("SELECT name FROM streams WHERE todo_entity = ? AND id != ?", (entity, stream_id))
                if other:
                    raise ValidationError(f"{entity} is already linked to {other['name']}")
            changes["todo_entity"] = entity
        if not changes:
            return row
        with self.db.tx():
            sets = ", ".join(f"{k} = ?" for k in changes)
            self.db.run(f"UPDATE streams SET {sets} WHERE id = ?", (*changes.values(), stream_id))
            self.log("stream_changed", None, {"stream": row["key"], "fields": sorted(changes)})
        return self.stream(stream_id)

    def order_streams(self, ids: list[int]) -> list[dict]:
        with self.db.tx():
            for i, sid in enumerate(ids):
                self.db.run("UPDATE streams SET sort_order = ? WHERE id = ?", (i, int(sid)))
        return self.streams()

    # ----- items -----

    def _raw(self, item_id: int) -> dict:
        row = self.db.one("SELECT * FROM items WHERE id = ?", (item_id,))
        if not row:
            raise NotFound("No such item")
        return row

    def stream_ids(self, item_id: int) -> list[int]:
        return [r["stream_id"] for r in self.db.all(
            "SELECT s.stream_id FROM item_streams s JOIN streams t ON t.id = s.stream_id "
            "WHERE s.item_id = ? ORDER BY t.context, t.sort_order", (item_id,))]

    def _set_streams(self, item_id: int, stream_ids: list[int]) -> None:
        self.db.run("DELETE FROM item_streams WHERE item_id = ?", (item_id,))
        for sid in dict.fromkeys(stream_ids):
            self.db.run("INSERT OR IGNORE INTO item_streams (item_id, stream_id) VALUES (?, ?)", (item_id, sid))

    def _resolve_streams(self, refs: Any) -> list[int]:
        ids = []
        for ref in refs or []:
            row = self.find_stream(ref)
            if not row:
                raise ValidationError(f"There's no stream called {ref}")
            ids.append(row["id"])
        return list(dict.fromkeys(ids))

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
        if "planned_day" in changes and changes["planned_day"]:
            changes["planned_week"] = None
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

    def complete(self, item_id: int, by: str = "app") -> dict:
        row = self._raw(item_id)
        if row["status"] == "done":
            return self.item(item_id)
        if row["status"] != "open":
            raise ValidationError("Only open work can be completed")
        extra = json.loads(row["extra"] or "{}")
        extra["markers_before"] = {"focus_day": row["focus_day"], **{m: row[m] for m in FLAG_MARKERS}}
        if row["source"] in TWO_WAY and by == "app":
            extra["push"] = extra.get("push") or "update"
        with self.db.tx():
            self._save_undo(f"Completed {row['title']}", item_id, row)
            self.db.run(
                "UPDATE items SET status = 'done', completed_at = :now, completed_by = :by, in_progress = 0, "
                "waiting = 0, watching = 0, ongoing = 0, focus_day = NULL, extra = :extra, updated_at = :now "
                "WHERE id = :id",
                {"now": _iso(self.clock()), "by": by, "extra": json.dumps(extra), "id": item_id})
            self.log("completed", item_id, {"by": by})
            self.links.after_complete(item_id)
            if getattr(self, "rules", None):
                self.rules.on_task_done(item_id)
        return self.item(item_id)

    def reopen(self, item_id: int, by: str = "app") -> dict:
        """Restore: the reverse of Complete, at any time. Markers come back as they were."""
        row = self._raw(item_id)
        if row["status"] == "open":
            return self.item(item_id)
        extra = json.loads(row["extra"] or "{}")
        before = extra.pop("markers_before", None) or {}
        if row["source"] in TWO_WAY and by == "app" and (row["status"] == "done" or row["source"] == "gmail"):
            extra["push"] = extra.get("push") or "update"
            extra.pop("deleted", None)
        today = self.today().isoformat()
        with self.db.tx():
            self.db.run(
                "UPDATE items SET status = 'open', completed_at = NULL, completed_by = NULL, "
                "focus_day = :focus, in_progress = :ip, waiting = :w, watching = :wa, ongoing = :o, extra = :extra, "
                "updated_at = :now WHERE id = :id",
                {"focus": before.get("focus_day") if before.get("focus_day") == today else None,
                 "ip": before.get("in_progress", 0), "w": before.get("waiting", 0), "wa": before.get("watching", 0),
                 "o": before.get("ongoing", 0), "extra": json.dumps(extra), "now": _iso(self.clock()), "id": item_id})
            self.log("restored", item_id, {"by": by, "from": row["status"]})
            self.links.after_reopen(item_id)
        return self.item(item_id)

    def archive(self, item_id: int) -> dict:
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        if row["source"] == "gmail":
            extra["push"] = "update"  # unstar it, so it doesn't come back
        with self.db.tx():
            self._save_undo(f"Archived {row['title']}", item_id, row)
            self.db.run("UPDATE items SET status = 'archived', extra = ?, updated_at = ? WHERE id = ?",
                        (json.dumps(extra), _iso(self.clock()), item_id))
            self.log("archived", item_id)
            self.links.after_complete(item_id)
        return self.item(item_id)

    def delete(self, item_id: int) -> dict:
        """Removed from every view. Kept for the undo window, and removed from its to-do list."""
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        extra["deleted"] = True
        if row["source"] in REMOVE_THERE and row["source_id"]:
            extra["push"] = "remove"
        with self.db.tx():
            self._save_undo(f"Deleted {row['title']}", item_id, row)
            self.db.run("UPDATE items SET status = 'gone', extra = ?, updated_at = ? WHERE id = ?",
                        (json.dumps(extra), _iso(self.clock()), item_id))
            self.log("deleted", item_id)
            self.links.after_complete(item_id)
        return self.item(item_id)

    def plan(self, item_id: int, day: str | None = None, week: str | None = None) -> dict:
        return self.update_item(item_id, {"planned_day": day, "planned_week": week if not day else None})

    # ----- priority order -----

    def _ordered_open(self) -> list[dict]:
        rows = self.db.all("SELECT id, weight, importance, created_at, key, source_rank, source_updated_at "
                           "FROM items WHERE status = 'open'")
        return sorted(rows, key=_order_key)

    def move(self, item_id: int, before_id: int | None = None, after_id: int | None = None) -> dict:
        """Put an item just before (or after) another in the shared order. Everything else keeps its
        relative order; items never ordered stay unordered unless they now sit above the moved one."""
        self._raw(item_id)
        rows = [r for r in self._ordered_open() if r["id"] != item_id]
        ids = [r["id"] for r in rows]
        if before_id is not None and before_id in ids:
            pos = ids.index(before_id)
        elif after_id is not None and after_id in ids:
            pos = ids.index(after_id) + 1
        else:
            pos = 0
        ids.insert(pos, item_id)
        weighted = {r["id"] for r in rows if r["weight"] is not None} | set(ids[: pos + 1])
        with self.db.tx():
            n = 0
            for iid in ids:
                if iid in weighted:
                    n += 1
                    self.db.run("UPDATE items SET weight = ? WHERE id = ?", (n * 1000.0, iid))
            self.log("moved", item_id, {"position": pos + 1})
        return self.item(item_id)

    # ----- reading for the screens -----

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
        from .links import progress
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
                "source_estimate": extra.get("estimate"), "source_estimate_from": extra.get("estimate_from"),
                "remind_at": r["remind_at"],
                "focus": r["focus_day"] == today.isoformat(),
                **{m: bool(r[m]) for m in FLAG_MARKERS},
                "weight": r["weight"], "status": r["status"], "completed_at": r["completed_at"],
                "completed_by": r["completed_by"], "created_at": r["created_at"], "updated_at": r["updated_at"],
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

    def activity(self, limit: int = 100) -> list[dict]:
        rows = self.db.all("SELECT a.*, i.title FROM activity a LEFT JOIN items i ON i.id = a.item_id "
                           "ORDER BY a.id DESC LIMIT ?", (limit,))
        for r in rows:
            r["data"] = json.loads(r["data"] or "{}")
        return rows

    # ----- quick add -----

    def parse_quick(self, text: str, context: str | None = None) -> dict:
        """'Buy filters #shopping !high tomorrow' -> title, streams, importance and planned day.

        #name picks a stream (several allowed). ! is high, !! critical, !low low.
        A day word at the end plans it: today, tomorrow, or a weekday.
        """
        text = str(text or "")
        parent = None
        if " > " in text:  # "Sign the contract > Solar install": a subtask of that task
            text, parent = text.rsplit(" > ", 1)
            parent = " ".join(parent.split()) or None
        words = text.split()
        streams: list[str] = []
        importance = None
        keep: list[str] = []
        for w in words:
            low = w.lower()
            if low.startswith("#") and len(low) > 1:
                row = self.find_stream(low[1:])
                if row:
                    streams.append(row["key"])
                    continue
            if low in ("!", "!high"):
                importance = "high"
                continue
            if low in ("!!", "!!!", "!critical"):
                importance = "critical"
                continue
            if low in ("!low", "!normal"):
                importance = low[1:]
                continue
            keep.append(w)
        planned = None
        today = self.today()
        if keep:
            last = keep[-1].lower().rstrip(".,")
            if last == "today":
                planned = today
            elif last in ("tomorrow", "tmr", "tmrw"):
                planned = today + timedelta(days=1)
            elif last in WEEKDAYS:
                ahead = (WEEKDAYS[last] - today.weekday()) % 7 or 7
                planned = today + timedelta(days=ahead)
            if planned:
                keep.pop()
                if keep and keep[-1].lower() in ("on", "by"):
                    keep.pop()
        match = self.find_parent(parent) if parent else None
        return {"title": " ".join(keep), "streams": streams, "importance": importance,
                "planned_day": planned.isoformat() if planned else None,
                "context": context if context in ("home", "work") else None,
                "parent": {"title": match["title"] if match else parent, "id": match["id"] if match else None,
                           "new": not match} if parent else None}

    def find_parent(self, name: str) -> dict | None:
        """The open task a quick add's "> Name" means: the same title, else one starting with it, else containing it."""
        want = " ".join(str(name or "").split()).lower()
        if not want:
            return None
        rows = self.db.all("SELECT id, title FROM items WHERE status = 'open' ORDER BY updated_at DESC")
        for test in (lambda t: t == want, lambda t: t.startswith(want), lambda t: want in t):
            for r in rows:
                if test(r["title"].lower()):
                    return r
        return None

    def set_plan(self, day: str, slots: list[dict]) -> int:
        """Times for several tasks on one day at once ("Fill the gaps", "Clear the plan"):
        [{"item": 12, "time": "10:30"}, {"item": 13, "time": null}]."""
        day = _date(day, "Day") or self.today().isoformat()
        changed = 0
        with self.db.tx():
            for slot in slots[:100]:
                item_id = int(slot["item"])
                row = self._raw(item_id)
                time_ = _hhmm(slot.get("time"))
                if row["status"] != "open":
                    continue
                if time_ is None and row["planned_time"] is None:
                    continue
                if time_ == row["planned_time"] and row["planned_day"] == day:
                    continue
                self.db.run("UPDATE items SET planned_day = ?, planned_week = NULL, planned_time = ?, updated_at = ? WHERE id = ?",
                            (day if time_ else row["planned_day"], time_, self._now_iso(), item_id))
                changed += 1
        return changed

    def quick_add(self, text: str, context: str | None = None, extra: dict | None = None) -> dict:
        parsed = self.parse_quick(text, context)
        parent = parsed.pop("parent", None)
        data = {k: v for k, v in parsed.items() if v}
        for key, value in (extra or {}).items():
            if value not in (None, "", []) and not data.get(key):
                data[key] = value
        if parent and parent["new"]:
            # no task by that name yet: start the bigger task too, in the same streams
            parent["id"] = self.create_item({"title": parent["title"], "streams": data.get("streams"),
                                             "context": data.get("context")})["id"]
        item = self.create_item(data)
        if parent:
            self.links.add("subtask", item["id"], parent["id"])
            item = self.item(item["id"])
        return item


def _order_key(r: dict) -> tuple:
    """Your order first; then importance; then a source's own priority score (highest first) and
    how recently the source changed it; then oldest first."""
    w = r.get("weight")
    rank = r.get("source_rank")
    updated = r.get("source_updated_at") or ""
    return (0 if w is not None else 1, w if w is not None else 0,
            IMPORTANCE_RANK.get(r.get("importance"), 2),
            0 if rank is not None else 1, -(rank or 0), -_epoch(updated),
            r.get("created_at") or "", r.get("key") or "")


def _epoch(text: str) -> float:
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp() if text else 0.0
    except ValueError:
        return 0.0


def _one_line(text: Any) -> str:
    return " ".join(str(text or "").split())[:300]


SAFE_SCHEME = re.compile(r"(https?://|mailto:|tel:)", re.I)


def safe_link(text: Any) -> str | None:
    """An address people can tap: web, email or phone only. Anything else is refused."""
    text = str(text or "").strip()
    if not text:
        return None
    if not SAFE_SCHEME.match(text) or any(ord(c) < 32 or ord(c) == 127 for c in text):
        raise ValidationError("Links start with http://, https://, mailto: or tel:")
    return text[:2000]


def _colour(text: Any) -> str:
    text = str(text or "").strip()
    if re.fullmatch(r"#[0-9a-fA-F]{6}", text):
        return text.lower()
    return "#6c757d"


def _todo_entity(text: Any) -> str | None:
    text = str(text or "").strip()
    if not text:
        return None
    if not re.fullmatch(r"todo\.[a-z0-9_]+", text):
        raise ValidationError("A to-do list looks like todo.shopping_list")
    return text
