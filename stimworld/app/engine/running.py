"""Running (engine)
For: the background loop, rules, and the state the screens and setup page read.
Remember: state() is what every screen gets; keep it quick."""

from __future__ import annotations

from datetime import datetime
import asyncio
from .. import __version__
from ..views_list import ViewsList
from .basics import AGENDA_SECONDS, ASANA_SECONDS, EMAIL_SECONDS, PRESENCE_SECONDS, TICK_SECONDS, TODO_SECONDS, _iso, log
from .health import HEALTH_SECONDS, REMINDER_SECONDS


class RunningPart:
    async def run(self) -> None:
        last_presence = last_todo = last_email = last_asana = last_agenda = last_health = 0.0
        loop = asyncio.get_running_loop()
        while True:
            try:
                t = loop.time()
                if t - last_presence >= PRESENCE_SECONDS:
                    last_presence = t
                    await self.refresh_presence()
                    await self.refresh_holiday()
                if t - last_agenda >= AGENDA_SECONDS or self.agenda.day != self.clock().date().isoformat():
                    last_agenda = t
                    await self.refresh_agenda()
                if t - last_todo >= TODO_SECONDS:
                    last_todo = t
                    await self.sync_todos()
                if self.email.gmail and t - last_email >= EMAIL_SECONDS:
                    last_email = t
                    await self.sync_email()
                if self.asana.client and t - last_asana >= ASANA_SECONDS:
                    last_asana = t
                    await self.sync_asana()
                if t - last_health >= HEALTH_SECONDS:
                    last_health = t
                    await self.refresh_health()
                await self.tick()
                await self.run_rules()
                if t - self._health_ticked >= REMINDER_SECONDS:
                    self._health_ticked = t
                    try:
                        await self.health_tick()
                    except Exception:  # noqa: BLE001 - Health never stops the rest
                        log.exception("Health reminders failed")
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - keep going whatever one round does
                log.exception("Background round failed")
            await asyncio.sleep(TICK_SECONDS)

    async def run_rules(self, force: bool = False) -> int:
        """The date checks (warranties), once a day or when asked."""
        today = self.clock().date().isoformat()
        if not force and self._rules_day == today:
            return 0
        self._rules_day = today
        made = self.rules.daily()
        if made:
            await self.changed("item")
        return made

    def state(self) -> dict:
        now = self.clock()
        start_of_day = _iso(datetime.combine(now.date(), datetime.min.time(), self.tz))
        seconds = self.timer.seconds_for()
        today_seconds = self.timer.seconds_for(since=start_of_day)
        return {
            "version": __version__, "change": self.version, "now": _iso(now), "today": now.date().isoformat(),
            "context": self.context_info(), "streams": self.work.streams(include_archived=True), "task_fields": self.work.task_fields(), "templates": self.work.templates(),
            "items": self.work.items_for_state(seconds, today_seconds), "timer": self.timer.view(now),
            "undo": self.work.pending_undo(), "settings": self.work.settings(),
            "todo_status": self.todo.status(), "email_status": self.email.status(), "asana_status": self.asana.status(),
            "agenda": {"day": self.agenda.day, "first": self.agenda.first, "last": self.agenda.last,
                       "events": self.agenda.events, "status": self.agenda.status},
            "setup": self.setup_state(), "connected": self.ha.configured,
            "register": {**self.register.view(), "files": self.files.view(), "files_ready": self.files.ready},
            "rules": self.rules.all(), "meeting_asks": self.work.connections.open_asks(), "block_ask": self.block_ask(), "to_move": self.to_move(),
            "worked": self.worked(), "reminders": self.reminders(),
            "views": ViewsList(self.db).all(),
        }

    def setup_state(self) -> dict:
        """The Get set up checklist on Today: what's done, and whether it's been hidden."""
        settings = self.work.settings()
        gmail = self.email.status().get("gmail") or {}
        todo = self.todo.status()
        return {
            "dismissed": bool(self.db.kv_get("setup_dismissed")),
            "phone": bool(settings.get("notify_targets")),
            "gmail": bool(gmail.get("configured") and gmail.get("ok")),
            "asana": bool(self.asana.client and self.asana.config()["enabled"]),
            "lists": bool(todo) and all(v.get("ok") for v in todo.values()),
            "pomodoro": bool(self.db.one("SELECT 1 FROM time_entries WHERE kind = 'pomodoro' LIMIT 1")),
        }

    def overview(self) -> dict:
        """The integration's view: small, and enough for its entities and to-do lists."""
        now = self.clock()
        info = self.context_info()
        start_of_day = _iso(datetime.combine(now.date(), datetime.min.time(), self.tz))
        today_seconds = self.timer.seconds_for(since=start_of_day)
        # Home Assistant's entities are seen by every account: what anyone may see, so nothing marked Health
        items = [i for i in self.work.items_for_state({}, {}) if not i["health"]]
        open_items = [i for i in items if i["status"] == "open"]
        timer = self.timer.view(now)
        if timer.get("item_id") and not any(i["id"] == timer["item_id"] for i in items):
            timer.update(item_id=None, intent=None)
        if timer.get("meeting"):  # every account sees these entities, so not the meeting's name
            timer["meeting"] = {"status": timer["meeting"]["status"], "held": timer["meeting"]["held"]}
        timer.pop("meetings_skipped", None)
        if timer.get("item_id"):
            match = next((i for i in items if i["id"] == timer["item_id"]), None)
            timer["item_title"] = match["title"] if match else None

        def slim(i: dict) -> dict:
            return {"id": i["id"], "title": i["title"], "description": i["description"],
                    "due": i["due"] or i["planned_day"], "today": i["today"], "focus": i["focus"],
                    "importance": i["importance"], "status": i["status"]}

        lists = {}
        for ctx in ("home", "work"):
            mine = [i for i in items if ctx in i["contexts"] or not i["contexts"]]
            lists[ctx] = {
                "open": len([i for i in mine if i["status"] == "open"]),
                "today": len([i for i in mine if i["today"]]),
                "done_today": len([i for i in mine if i["status"] == "done"
                                   and (i["completed_at"] or "") >= start_of_day]),
                "items": [slim(i) for i in mine if i["status"] == "open"
                          or (i["status"] == "done" and (i["completed_at"] or "") >= start_of_day)][:200],
            }
        return {
            "version": __version__, "panel_path": self.panel_path, "context": info, "timer": timer,
            "lists": lists, "focus": [slim(i) for i in open_items if i["focus"]],
            "seconds_today": sum(today_seconds.values()),
        }
