"""Settings (work)
For: the time zone, today's date, the saved settings, and the first streams on a new install.
Remember: update_settings checks every value it's given and refuses the whole change if one is wrong."""

from __future__ import annotations

from datetime import date
from typing import Any
import re
from ..context import CONTEXTS
from ..timer import DEFAULT_POMODORO
from .basics import DEFAULT_SETTINGS, DEFAULT_STREAMS, SETTINGS_KEY, ValidationError, _iso


class SettingsPart:
    def _now_iso(self) -> str:
        return _iso(self.clock())

    @property
    def tz(self):
        return self.clock().tzinfo

    def today(self) -> date:
        return self.clock().date()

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
            elif key == "capacity_hours":
                try:
                    hours = [round(float(h), 2) for h in value]
                except (TypeError, ValueError):
                    raise ValidationError("Capacity is hours a day, such as 7.6") from None
                if len(hours) != 7 or not all(0 <= h <= 24 for h in hours):
                    raise ValidationError("Capacity is 0 to 24 hours for each day of the week")
                clean[key] = hours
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
                for k in ("auto_start_breaks", "auto_start_focus", "pause_for_meetings"):
                    if k in value:
                        pomo[k] = bool(value[k])
                clean[key] = pomo
            elif key == "notify_targets":
                clean[key] = [str(t) for t in value if str(t).startswith("notify.")]
            elif key == "notify_browsers_off":
                clean[key] = [t for t in value if isinstance(t, str) and t.startswith("notify.")]
            elif key == "phone_for":
                real = {s["id"] for s in self.streams(include_archived=True)}
                clean[key] = {"home": bool(value.get("home")), "work": bool(value.get("work")),
                              "streams": [int(i) for i in value.get("streams") or [] if str(i).isdigit() and int(i) in real]}
            elif key == "asana":
                from ..asana_sync import clean_config
                clean[key] = clean_config(current.get("asana") or {}, value or {})
            elif key == "gmail_bridge_url":
                from ..gmail_bridge import valid_url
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

    def seed(self) -> None:
        """Starting streams, the first time only. Rename or archive them in Settings."""
        if self.db.one("SELECT 1 FROM streams LIMIT 1"):
            return
        now = _iso(self.clock())
        with self.db.tx():
            for i, (key, name, ctx, color, todo) in enumerate(DEFAULT_STREAMS):
                self.db.run("INSERT INTO streams (key, name, context, color, sort_order, todo_entity, created_at) "
                            "VALUES (?, ?, ?, ?, ?, ?, ?)", (key, name, ctx, color, i, todo, now))
