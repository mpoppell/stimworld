"""Events and notices (engine)
For: telling open screens that something changed, Home Assistant events, and phone notices.
Remember: call changed() after every change, so every open screen redraws."""

from __future__ import annotations

from datetime import datetime
from datetime import timedelta
from typing import Any
import asyncio
from ..timer import TimerError
from .basics import ACTION_PREFIX, UPDATED_EVENT, _iso, log


class EventsPart:
    def clock(self) -> datetime:
        if self._clock:
            return self._clock().astimezone(self.tz)
        return datetime.now(self.tz)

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

    async def handle_event(self, event_type: str, data: dict) -> None:
        await self.health_event(event_type, data)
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
            elif verb == "RESUME":
                waiting = (self.timer.state or {}).get("status") == "waiting"
                await self.timer_action("next" if waiting else "resume")
            elif verb == "SKIP":
                await self.timer_action("skip")
            elif verb == "STOP":
                await self.timer_action("stop")
            elif await self.block_action(verb):
                pass
            elif await self.meeting_action(verb):
                pass
            elif verb.startswith("DONE_"):
                await self.item_action(int(verb[5:]), "complete")
            elif verb.startswith("SNOOZE_"):
                item_id = int(verb[7:])
                await self.item_update(item_id, {"remind_at": _iso(self.clock() + timedelta(hours=1))})
        except (TimerError, ValueError, LookupError) as err:
            log.info("Notification action %s: %s", action, err)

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
