"""The running app: context, timer, reminders and to-do sync, and telling everyone about changes.

Background loop (every few seconds): move the pomodoro on, send due reminders, work out the
context. Presence and the holiday calendar are read once a minute and whenever Home Assistant
says the person moved. To-do lists are read every five minutes, when Home Assistant says a
list changed, and straight after a change here.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from . import __version__
from .context import LABELS, auto_context, effective, in_working_hours, where
from .db import Database
from .agenda import Agenda
from .asana import AsanaClient
from .asana_sync import AsanaSync
from .email_sync import EmailSync
from .gmail import GmailMailbox
from .gmail_bridge import GmailBridge, bridge_key, valid_url
from .ha import HomeAssistant
from .timer import PHASE_NAMES, Timer, TimerError
from .todo_sync import TodoSync
from .work import Work

log = logging.getLogger(__name__)

TICK_SECONDS = 5
PRESENCE_SECONDS = 60
TODO_SECONDS = 300
EMAIL_SECONDS = 180
ASANA_SECONDS = 300
AGENDA_SECONDS = 300
OVERRIDE_KEY = "context_override"
UPDATED_EVENT = "stimworld_updated"
TIMER_EVENT = "stimworld_timer"
CONTEXT_EVENT = "stimworld_context"
ACTION_PREFIX = "STIMWORLD_"


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


class Engine:
    def __init__(self, db: Database, ha: HomeAssistant, tz: ZoneInfo | None = None,
                 panel_path: str | None = None, clock=None, gmail: GmailMailbox | None = None,
                 asana: AsanaClient | None = None) -> None:
        self.db = db
        self.ha = ha
        self.tz = tz or ZoneInfo("Australia/Melbourne")
        self.panel_path = panel_path
        self._clock = clock
        self.work = Work(db, self.clock)
        from .register import Register
        self.register = Register(self.work)
        from .files import Files
        from .rules import Rules
        self.files = Files(self.work, db.path.parent / "thumbs")
        self.rules = Rules(self.work)
        self._rules_day = None
        self.timer = Timer(db, self.clock, self.work.settings)
        self.todo = TodoSync(db, self.work, ha, self.clock)
        self._imap = gmail  # the app-password mailbox, if set up in the app's Configuration
        self.email = EmailSync(db, self.work, self.clock, gmail)
        self.choose_gmail()
        self._email_task: asyncio.Task | None = None
        self.asana = AsanaSync(db, self.work, self.clock, asana)
        self.make_asana = AsanaClient  # how a pasted token becomes a client
        self._asana_task: asyncio.Task | None = None
        self.agenda = Agenda(self.ha.calendar_events, self.tz)
        self.agenda.lookup = self._google_calendar_id
        self._ahead_day: str | None = None
        self.presence: str | None = None
        self.holidays: dict[str, bool] = {}
        self.last_context: str | None = None
        self.version = 0
        self._listeners: set[asyncio.Queue] = set()
        self._sync_soon: set[str] = set()
        self._sync_task: asyncio.Task | None = None

    def clock(self) -> datetime:
        if self._clock:
            return self._clock().astimezone(self.tz)
        return datetime.now(self.tz)

    # ----- change notifications -----

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=5)
        self._listeners.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        self._listeners.discard(q)

    async def changed(self, what: str = "state") -> None:
        """Something changed: open screens fetch fresh state, the integration refreshes."""
        await self.notify_ready()
        self.version += 1
        for q in list(self._listeners):
            if q.full():
                continue
            q.put_nowait(self.version)
        await self.ha.fire_event(UPDATED_EVENT, {"what": what, "version": self.version})
        await self._check_context()

    # ----- context -----

    def holiday_today(self) -> bool:
        return self.holidays.get(self.clock().date().isoformat(), False)

    def context_info(self) -> dict:
        settings = self.work.settings()
        now = self.clock()
        holiday = self.holiday_today()
        auto = auto_context(now, settings, self.presence, holiday)
        override = self.db.kv_get(OVERRIDE_KEY)
        decision, keep, manual = effective(auto, override)
        if override and keep is None:
            self.db.kv_set(OVERRIDE_KEY, None)  # auto has moved on since the choice was made
        return {
            "context": decision.context, "label": LABELS[decision.context], "manual": manual,
            "reason": decision.reason, "auto": auto.context, "auto_reason": auto.reason,
            "where": where(self.presence, settings), "presence": self.presence,
            "holiday": holiday, "working_hours": in_working_hours(now, settings, holiday),
        }

    async def set_context(self, choice: str) -> dict:
        choice = (choice or "").lower()
        if choice == "auto":
            self.db.kv_set(OVERRIDE_KEY, None)
        elif choice in LABELS:
            auto = self.context_info()["auto"]
            self.db.kv_set(OVERRIDE_KEY, {"context": choice, "auto_when_set": auto, "at": _iso(self.clock())})
        else:
            raise ValueError("Choose Auto, Home, Work or Both")
        self.work.log("context", None, {"choice": choice})
        await self.changed("context")
        return self.context_info()

    async def _check_context(self) -> None:
        info = self.context_info()
        if info["context"] != self.last_context:
            previous, self.last_context = self.last_context, info["context"]
            if previous is not None:
                log.info("Context is now %s (%s)", info["label"], info["reason"])
                await self.ha.fire_event(CONTEXT_EVENT, {"context": info["context"], "from": previous,
                                                         "reason": info["reason"], "manual": info["manual"]})
                for q in list(self._listeners):
                    if not q.full():
                        q.put_nowait(self.version)

    async def refresh_presence(self) -> None:
        entity = self.work.settings().get("presence_entity")
        if entity:
            state = await self.ha.get_state(entity)
            if state is not None:
                self.presence = state.get("state")

    async def refresh_holiday(self) -> None:
        cal = self.work.settings().get("holiday_calendar")
        today = self.clock().date()
        key = today.isoformat()
        if not cal or key in self.holidays:
            return
        start = datetime.combine(today, datetime.min.time(), self.tz)
        events = await self.ha.calendar_events(cal, _iso(start), _iso(start + timedelta(days=1)))
        if events is None:
            return  # try again next time
        self.holidays = {key: any(_covers_day(e, key) for e in events)}

    # ----- Home Assistant events -----

    async def handle_event(self, event_type: str, data: dict) -> None:
        if event_type == "mobile_app_notification_action":
            await self.notification_action(str(data.get("action") or ""))
        elif event_type == "state_changed":
            entity = data.get("entity_id")
            settings = self.work.settings()
            if entity and entity == settings.get("presence_entity"):
                new = data.get("new_state") or {}
                self.presence = new.get("state")
                await self._check_context()
            elif entity and entity.startswith("todo."):
                if any(s["todo_entity"] == entity for s in self.todo.linked_streams()):
                    self.sync_soon(entity)

    async def notification_action(self, action: str) -> None:
        if not action.startswith(ACTION_PREFIX):
            return
        verb = action[len(ACTION_PREFIX):]
        try:
            if verb in ("START_NEXT", "START_FOCUS", "START_BREAK"):
                await self.timer_action("next")
            elif verb == "SKIP":
                await self.timer_action("skip")
            elif verb == "STOP":
                await self.timer_action("stop")
            elif verb.startswith("DONE_"):
                await self.item_action(int(verb[5:]), "complete")
            elif verb.startswith("SNOOZE_"):
                item_id = int(verb[7:])
                await self.item_update(item_id, {"remind_at": _iso(self.clock() + timedelta(hours=1))})
        except (TimerError, ValueError, LookupError) as err:
            log.info("Notification action %s: %s", action, err)

    # ----- notifications -----

    async def notify(self, title: str, message: str, actions: list[dict], tag: str, kind: str) -> None:
        settings = self.work.settings()
        if not settings.get(f"notify_{kind}", True):
            return
        for target in settings.get("notify_targets") or []:
            service = target.split(".", 1)[1] if target.startswith("notify.") else target
            data: dict[str, Any] = {"tag": tag, "channel": "Stimworld", "importance": "high", "actions": actions,
                                    "push": {"interruption-level": "time-sensitive"}}
            if self.panel_path:
                data["clickAction"] = self.panel_path
                data["url"] = self.panel_path
            await self.ha.call_service("notify", service, {"title": title, "message": message, "data": data})

    async def clear_notification(self, tag: str) -> None:
        """Take a notification off the phone (a reminder for a task that's now done)."""
        for target in self.work.settings().get("notify_targets") or []:
            service = target.split(".", 1)[1] if target.startswith("notify.") else target
            try:
                await self.ha.call_service("notify", service, {"message": "clear_notification", "data": {"tag": tag}})
            except Exception:  # noqa: BLE001
                log.debug("Couldn't clear %s on %s", tag, target)

    async def _timer_events(self, events: list[dict]) -> None:
        view = self.timer.view()
        item = None
        if view.get("item_id"):
            try:
                item = self.work.item(view["item_id"])
            except LookupError:
                item = None
        for ev in events:
            await self.ha.fire_event(TIMER_EVENT, {**ev, "item_title": item["title"] if item else None})
            if ev["type"] == "phase_end":
                if ev["ended"] == "focus":
                    title = "Focus round done"
                    nxt = PHASE_NAMES[ev["next"]].lower()
                    if ev["started"]:
                        mins = self.timer.pomodoro_settings()[ev["next"]]
                        message = f"Time for a {nxt}: {mins} minutes."
                        actions = [{"action": f"{ACTION_PREFIX}SKIP", "title": "Skip break"},
                                   {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}]
                    else:
                        message = f"Start your {nxt} when you're ready."
                        actions = [{"action": f"{ACTION_PREFIX}START_NEXT", "title": "Start break"},
                                   {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}]
                else:
                    title = "Break's over"
                    message = (f"Back to {item['title']}." if item else "Back to it.") if ev["started"] \
                        else "Start the next focus round when you're ready."
                    actions = ([{"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}] if ev["started"] else
                               [{"action": f"{ACTION_PREFIX}START_FOCUS", "title": "Start focus"},
                                {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}])
                if not ev.get("skipped"):
                    await self.notify(title, message, actions, "stimworld_timer", "pomodoro")
            elif ev["type"] == "long_running":
                await self.notify("Timer still running",
                                  f"It's been going {ev['hours']:g} hours. Still on it?",
                                  [{"action": f"{ACTION_PREFIX}STOP", "title": "Stop it"}],
                                  "stimworld_timer", "pomodoro")

    async def check_reminders(self) -> bool:
        now = _iso(self.clock())
        due = self.db.all("SELECT id, title FROM items WHERE status = 'open' AND remind_at IS NOT NULL "
                          "AND remind_at <= ? AND reminded_at IS NULL", (now,))
        for row in due:
            self.db.run("UPDATE items SET reminded_at = ? WHERE id = ?", (now, row["id"]))
            self.work.log("reminded", row["id"])
            await self.notify("Reminder", row["title"],
                              [{"action": f"{ACTION_PREFIX}DONE_{row['id']}", "title": "Done"},
                               {"action": f"{ACTION_PREFIX}SNOOZE_{row['id']}", "title": "In an hour"}],
                              f"stimworld_item_{row['id']}", "reminders")
        return bool(due)

    # ----- to-do sync -----

    def sync_soon(self, entity: str | None = None) -> None:
        """Sync a list (or all) shortly, once, however many changes asked for it."""
        self._sync_soon.add(entity or "*")
        if self._sync_task and not self._sync_task.done():
            return
        try:
            self._sync_task = asyncio.get_running_loop().create_task(self._sync_later())
        except RuntimeError:
            pass

    async def _sync_later(self) -> None:
        await asyncio.sleep(1)
        wanted, self._sync_soon = self._sync_soon, set()
        try:
            changed = False
            for stream in self.todo.linked_streams():
                if "*" in wanted or stream["todo_entity"] in wanted:
                    changed = await self.todo.sync_entity(stream) or changed
            if changed:
                await self.changed("todo")
        except Exception:  # noqa: BLE001
            log.exception("To-do sync failed")

    def choose_gmail(self) -> None:
        """The Apps Script bridge when its address is saved, otherwise the app password (if any)."""
        url = self.work.settings().get("gmail_bridge_url") or ""
        current = self.email.gmail
        if url and valid_url(url):
            if not (isinstance(current, GmailBridge) and current.url == url):
                self.email.gmail = GmailBridge(url, bridge_key(self.db))
        else:
            self.email.gmail = self._imap

    def email_soon(self) -> None:
        """Send a change to Gmail shortly (once, however many changes asked)."""
        if not self.email.gmail or (self._email_task and not self._email_task.done()):
            return
        try:
            self._email_task = asyncio.get_running_loop().create_task(self._email_later())
        except RuntimeError:
            pass

    async def _email_later(self) -> None:
        await asyncio.sleep(1)
        await self.sync_email()

    async def sync_email(self) -> None:
        try:
            if await self.email.sync_gmail():
                await self.changed("email")
        except Exception:  # noqa: BLE001
            log.exception("Email sync failed")

    def asana_soon(self) -> None:
        if not self.asana.client or (self._asana_task and not self._asana_task.done()):
            return
        try:
            self._asana_task = asyncio.get_running_loop().create_task(self._asana_later())
        except RuntimeError:
            pass

    async def _asana_later(self) -> None:
        await asyncio.sleep(1)
        if await self.asana.push_soon():
            await self.changed("asana")

    async def sync_asana(self, full: bool | None = None) -> None:
        try:
            if await self.asana.refresh(full):
                await self.changed("asana")
        except Exception:  # noqa: BLE001
            log.exception("Asana sync failed")

    async def _google_calendar_id(self, entity_id: str) -> str | None:
        """Which Google calendar a calendar entity is, from Home Assistant's entity registry."""
        from .agenda import google_calendar_id
        if not hasattr(self.ha, "ws_call"):
            return None
        entry = await self.ha.ws_call({"type": "config/entity_registry/get", "entity_id": entity_id})
        if not entry or entry.get("platform") != "google":
            return None
        return google_calendar_id(entry.get("unique_id"))

    async def refresh_agenda(self) -> None:
        try:
            calendars = self.work.settings().get("calendars") or {}
            changed = await self.agenda.refresh(calendars, self.clock())
            meetings = self.work.meetings
            meetings.refresh(self.agenda.events, window=(self.agenda.first, self.agenda.last))
            today = self.clock().date().isoformat()
            if self._ahead_day != today and self.db.one("SELECT 1 FROM meetings LIMIT 1"):
                self._ahead_day = today  # remembered meetings: read 90 days ahead once a day, to match them
                ahead = await self.agenda.read_ahead(calendars, self.clock())
                last = (self.clock().date() + timedelta(days=90)).isoformat()
                meetings.refresh(ahead, window=(today, last), ahead=True)
            if changed:
                await self.changed("agenda")
        except Exception:  # noqa: BLE001
            log.exception("Calendar read failed")

    async def sync_todos(self) -> None:
        if await self.todo.sync_all():
            await self.changed("todo")

    # ----- actions used by the screens and Home Assistant -----

    async def notify_ready(self) -> None:
        """Tasks whose dependencies are now all done: tell the phone they can start."""
        for item_id in self.work.links.take_ready():
            try:
                item = self.work.item(item_id)
            except LookupError:
                continue
            if item["status"] != "open":
                continue
            await self.notify("Ready to start", item["title"],
                              [{"action": f"{ACTION_PREFIX}DONE_{item_id}", "title": "Done"}],
                              f"stimworld_item_{item_id}", "reminders")

    async def _asana_mirror(self, kind: str, item_id: int, target_id: int, adding: bool) -> bool:
        from .asana import AsanaError
        from .work import ValidationError
        try:
            return await self.asana.mirror_link(kind, item_id, target_id, adding)
        except AsanaError as err:
            raise ValidationError(f"Asana didn't take that change: {err}") from err

    async def link_add(self, data: dict) -> None:
        """Connect two tasks. A subtask or dependency between Asana tasks is made in Asana too (first,
        so nothing changes here if Asana says no)."""
        kind = str(data.get("kind") or "")
        item, target = data.get("item"), data.get("target")
        if kind in ("subtask", "dependency") and item and target and not data.get("event"):
            self.work.links._row(int(item))  # both still here, before asking Asana
            self.work.links._row(int(target))
            if await self._asana_mirror(kind, int(item), int(target), True):
                self.work.links.add(kind, int(item), int(target), origin="asana")
                await self.changed("item")
                return
        self.work.links.add(kind, item, target, data.get("event"), data.get("lead_days"))
        await self.changed("item")

    async def connect(self, data: dict) -> dict:
        """Connect two ends from the one Connect box, making the second one first if it's new.
        Task-to-task subtasks and dependencies go through link_add, so Asana mirrors them."""
        from .connections import as_end
        from .register import TIE_KINDS
        kind = str(data.get("kind") or "connected")
        created = None

        def end_of(given) -> tuple[str, int]:
            """An end, or a new one made now: {new: task | thing | meeting, title}."""
            nonlocal created
            if not (isinstance(given, dict) and given.get("new")):
                return as_end(given)
            title = " ".join(str(given.get("title") or "").split())
            new = given["new"]
            if new == "task":
                made = ("task", self.work.create_item({"title": title})["id"])
            elif new == "thing":
                made = ("thing", self.register.create({"name": title, "status": "wishlist"})["id"])
            elif new == "meeting":
                made = ("meeting", self.work.meetings.create(title, every=bool(given.get("every")))["id"])
            else:
                from .work import ValidationError
                raise ValidationError("Choose a task, thing or meeting to make")
            created = self.work.connections.ends_info([made]).get(made)
            return made

        with self.db.tx():
            a = end_of(data.get("a"))
            b = end_of(data.get("b") or {})
            c = self.work.connections
            if a[0] == "task" and b[0] == "task" and kind in ("subtask", "dependency", "leads_to", "connected"):
                pass  # below, outside the transaction, so Asana is asked first
            elif kind in ("dependency", "leads_to") and a[0] == "task":
                self.work.links.add(kind, a[1], end=b, lead_days=data.get("lead_days"))
            elif kind == "where" and a[0] == "task" and b[0] == "thing":
                self.register.set_where(a[1], b[1], main=not c.rows("where", a=a))
            elif kind in TIE_KINDS and a[0] == b[0] == "thing":
                self.register.tie({"kind": kind, "from_id": a[1], "to_id": b[1], "note": data.get("note")})
            else:
                c.add(kind, a, b)
        if a[0] == "task" and b[0] == "task" and kind in ("subtask", "dependency", "leads_to", "connected"):
            await self.link_add({"kind": "linked" if kind == "connected" else kind, "item": a[1], "target": b[1]})
        stored = "connected" if kind == "linked" else kind
        first, second = (b, a) if stored == "connected" and b < a else (a, b)
        row = self.work.connections.find(stored, first, second)
        await self.changed("item")
        return {"connection": row, "created": created}

    async def connection_change(self, connection_id: int, data: dict) -> dict:
        c = self.work.connections
        row = c.get(connection_id)
        if not row:
            from .db import NotFound
            raise NotFound("That connection isn't there any more")
        out: dict = {}
        if "ticked" in data:
            if row["kind"] == "get" and row["b_kind"] == "task":
                # a task on the list is completed (or reopened) the usual way: synced, its reminder and timer cleared
                status = (self.work.item(row["b_id"]) or {}).get("status")
                if data["ticked"] and status == "open":
                    await self.item_action(row["b_id"], "complete")
                elif not data["ticked"] and status == "done":
                    await self.item_action(row["b_id"], "reopen")
            out = c.tick(row["id"], bool(data["ticked"]))
        if data.get("main") and row["kind"] == "where":
            self.register.set_main_where(row["a_id"], row["b_id"])
        if data.get("kind") and data["kind"] != row["kind"]:
            await self.connection_remove(row["id"])
            out = await self.connect({"kind": data["kind"], "a": (row["a_kind"], row["a_id"]),
                                      "b": (row["b_kind"], row["b_id"])})
        await self.changed("item")
        return out

    async def connection_remove(self, connection_id: int) -> None:
        from .register import TIE_KINDS
        row = self.work.connections.get(connection_id)
        if not row:
            return
        if row["kind"] in TIE_KINDS:
            self.register.untie(row["id"])
        elif row["kind"] == "where":
            with self.db.tx():
                self.work.connections.remove(row["id"])
                self.register._sync_main(row["a_id"])
        else:
            await self.link_remove(row["id"])
        await self.changed("item")

    async def link_remove(self, link_id: int) -> None:
        row = self.work.links.row(int(link_id))
        if row and row["origin"] == "asana":
            await self._asana_mirror(row["kind"], row["item_id"], row["target_id"], False)
        self.work.links.remove(link_id)
        await self.changed("item")

    async def asana_notes(self, item_id: int, name: str, text: str) -> None:
        from .asana import AsanaError
        from .work import ValidationError
        try:
            await self.asana.set_notes(item_id, name, text)
        except AsanaError as err:
            raise ValidationError(str(err)) from err
        await self.changed("item")

    async def asana_title(self, item_id: int, title: str) -> None:
        from .asana import AsanaError
        from .work import ValidationError
        try:
            await self.asana.set_title(item_id, title)
        except AsanaError as err:
            raise ValidationError(str(err)) from err
        await self.changed("item")

    async def after_item(self, item: dict, what: str = "item") -> dict:
        if item.get("source") == "ha_todo" and item.get("todo_entity"):
            self.sync_soon(item["todo_entity"])
        if item.get("source") == "gmail":
            self.email_soon()
        if item.get("source") == "asana":
            self.asana_soon()
        await self.changed(what)
        return item

    async def item_create(self, data: dict) -> dict:
        return await self.after_item(self.work.create_item(data))

    async def quick_add(self, text: str, context: str | None, extra: dict | None = None) -> dict:
        ctx = context if context in ("home", "work") else None
        if ctx is None and self.context_info()["context"] in ("home", "work"):
            ctx = self.context_info()["context"]
        item = self.work.quick_add(text, ctx, extra)
        up = next((c for c in item["connections"] if c["kind"] == "parent"), None)
        if up and await self._asana_mirror("subtask", item["id"], up["other"], True):  # "> an Asana task"
            self.work.links.add("subtask", item["id"], up["other"], origin="asana")
            item = self.work.item(item["id"])
        return await self.after_item(item)

    def remind_time(self, minutes: float) -> str:
        """In this many minutes, but never overnight: a reminder due 10 pm to 7 am waits until 7:30 am."""
        at = self.clock().astimezone(self.tz) + timedelta(minutes=max(float(minutes), 0))
        if at.hour >= 22:
            at = (at + timedelta(days=1)).replace(hour=7, minute=30, second=0, microsecond=0)
        elif at.hour < 7:
            at = at.replace(hour=7, minute=30, second=0, microsecond=0)
        return _iso(at)

    async def add_from_ha(self, payload: dict) -> tuple[dict, bool]:
        """A task from a Home Assistant automation. With a key, there's at most one open task for it:
        a second finish brings the open one back to today and starts its reminder again."""
        key = str(payload.get("key") or "").strip() or None
        ctx = payload.get("context")
        extra = {k: payload[k] for k in ("streams", "planned_day", "importance", "description", "focus") if payload.get(k)}
        if payload.get("stream"):
            extra["streams"] = [payload["stream"]]
        if payload.get("remind_in") not in (None, ""):
            extra["remind_at"] = self.remind_time(payload["remind_in"])
        if key:
            existing = self.work.find_open_by_key(key)
            if existing:
                changes = {"planned_day": extra.get("planned_day") or self.work.today().isoformat()}
                if extra.get("remind_at"):
                    changes["remind_at"] = extra["remind_at"]
                return await self.item_update(existing[0], changes), False
            extra["ha_key"] = key
        title = str(payload.get("title") or "").strip()
        if payload.get("parse", True):
            return await self.quick_add(title, ctx, extra), True
        return await self.item_create({"title": title, "context": ctx, **extra}), True

    async def complete_by_key(self, key: str) -> int:
        """Tick off the open tasks an automation added with this key; how many."""
        ids = self.work.find_open_by_key(str(key or "").strip())
        for item_id in ids:
            await self.item_action(item_id, "complete")
        return len(ids)

    async def item_update(self, item_id: int, data: dict) -> dict:
        return await self.after_item(self.work.update_item(item_id, data))

    async def item_markers(self, item_id: int, data: dict) -> dict:
        return await self.after_item(self.work.set_markers(item_id, data))

    async def item_action(self, item_id: int, action: str) -> dict:
        fn = {"complete": self.work.complete, "reopen": self.work.reopen, "archive": self.work.archive,
              "delete": self.work.delete}[action]
        reminded = action in ("complete", "archive", "delete") and self.db.one(
            "SELECT reminded_at FROM items WHERE id = ?", (item_id,))
        item = fn(item_id)
        if reminded and reminded["reminded_at"]:
            await self.clear_notification(f"stimworld_item_{item_id}")
        if action in ("complete", "archive", "delete"):
            state = self.timer.state
            if state and state.get("item_id") == item_id and state.get("mode") == "timer":
                self.timer.stop()
        return await self.after_item(item)

    async def item_move(self, item_id: int, before: int | None, after: int | None) -> dict:
        return await self.after_item(self.work.move(item_id, before, after), "order")

    async def undo(self) -> dict:
        result = self.work.undo()
        await self.after_item(result["item"])
        return result

    async def timer_action(self, action: str, data: dict | None = None) -> dict:
        data = data or {}
        if action == "start":
            item_id = data.get("item_id")
            if item_id is not None:
                self.work.item(int(item_id))  # must exist
            ctx = self.context_info()["context"]
            events = self.timer.start(data.get("mode") or "pomodoro", int(item_id) if item_id is not None else None,
                                      data.get("intent"), ctx)
        elif action == "pause":
            events = self.timer.pause()
        elif action == "resume":
            events = self.timer.resume()
        elif action == "stop":
            events = self.timer.stop()
        elif action == "skip":
            events = self.timer.skip()
        elif action == "next":
            events = self.timer.start_next()
        elif action == "toggle":
            state = self.timer.state
            if not state:
                events = self.timer.start("pomodoro", None, None, self.context_info()["context"])
            elif state["status"] == "running":
                events = self.timer.pause()
            elif state["status"] == "paused":
                events = self.timer.resume()
            else:
                events = self.timer.start_next()
        else:
            raise TimerError("Unknown timer action")
        await self._timer_events(events)
        await self.changed("timer")
        return self.timer.view()

    # ----- the loop -----

    async def tick(self) -> None:
        events = self.timer.tick()
        changed = bool(events)
        if events:
            await self._timer_events(events)
        changed = await self.check_reminders() or changed
        if changed:
            await self.changed("tick")
        else:
            await self._check_context()

    async def run(self) -> None:
        last_presence = last_todo = last_email = last_asana = last_agenda = 0.0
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
                await self.tick()
                await self.run_rules()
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

    # ----- what screens and Home Assistant read -----

    def state(self) -> dict:
        now = self.clock()
        start_of_day = _iso(datetime.combine(now.date(), datetime.min.time(), self.tz))
        seconds = self.timer.seconds_for()
        today_seconds = self.timer.seconds_for(since=start_of_day)
        return {
            "version": __version__, "change": self.version, "now": _iso(now), "today": now.date().isoformat(),
            "context": self.context_info(), "streams": self.work.streams(include_archived=True),
            "items": self.work.items_for_state(seconds, today_seconds), "timer": self.timer.view(now),
            "undo": self.work.pending_undo(), "settings": self.work.settings(),
            "todo_status": self.todo.status(), "email_status": self.email.status(), "asana_status": self.asana.status(),
            "agenda": {"day": self.agenda.day, "first": self.agenda.first, "last": self.agenda.last,
                       "events": self.agenda.events, "status": self.agenda.status},
            "setup": self.setup_state(), "connected": self.ha.configured,
            "register": {**self.register.view(), "files": self.files.view(), "files_ready": self.files.ready},
            "rules": self.rules.all(),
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
        items = self.work.items_for_state({}, {})
        open_items = [i for i in items if i["status"] == "open"]
        timer = self.timer.view(now)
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


def _covers_day(event: dict, day: str) -> bool:
    start = event.get("start") or {}
    end = event.get("end") or {}
    s = start.get("date") or (start.get("dateTime") or "")[:10] if isinstance(start, dict) else str(start)[:10]
    e = end.get("date") or (end.get("dateTime") or "")[:10] if isinstance(end, dict) else str(end)[:10]
    if not s:
        return False
    if isinstance(end, dict) and end.get("date"):
        return s <= day < e  # all-day events end the day after
    return s <= day <= (e or s)
