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
            await self.notification_action(str(data.get("action") or ""), data.get("tag"))
        elif event_type == "state_changed":
            entity = data.get("entity_id")
            settings = self.work.settings()
            if entity and entity.startswith("event.") and await self._browser_answer(entity, data.get("new_state") or {}, data.get("old_state")):
                return
            if entity and entity == settings.get("presence_entity"):
                new = data.get("new_state") or {}
                self.presence = new.get("state")
                await self._check_context()
            elif entity and entity.startswith("todo."):
                if any(s["todo_entity"] == entity for s in self.todo.linked_streams()):
                    self.sync_soon(entity)

    async def _browser_answer(self, entity: str, new: dict, old: dict | None) -> bool:
        """A browser's event entity changed: a button pressed there is the same answer as on the phone (Health's too).
        A click on the notification itself, or it arriving or closing, isn't an answer. Nor is the last click coming back
        when Home Assistant restores the entity (no old state, back from unavailable, or the same firing time)."""
        if not any(b.get("event") == entity for b in await self.browsers()):
            return False
        attrs = new.get("attributes") or {}
        fresh = bool(old) and old.get("state") not in ("unavailable", "unknown", None) and old.get("state") != new.get("state")
        if fresh and attrs.get("event_type") == "clicked" and attrs.get("action"):
            await self.handle_event("mobile_app_notification_action", {"action": str(attrs["action"]), "tag": attrs.get("tag")})
        return True

    async def notification_action(self, action: str, tag: str | None = None) -> None:
        """A button on a Stimworld notification, from a phone or a browser. The first answer takes it back everywhere."""
        if not action.startswith(ACTION_PREFIX):
            return
        tag = tag or self.__dict__.get("_sent_tags", {}).get(action)
        if tag:
            await self.clear_notification(tag)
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

    async def notify(self, title: str, message: str, actions: list[dict], tag: str, kind: str, item_id: int | None = None) -> None:
        """Every notification: to the browsers, and the phone where it's switched on (engine/routing). `item_id`: its task."""
        if not self.work.settings().get(f"notify_{kind}", True):
            return
        await self.route(title, message, actions, tag, item_id)

    async def clear_notification(self, tag: str) -> None:
        """Take a notification off every browser and phone (a reminder for a task that's now done, an answered question)."""
        await self.take_back(tag)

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
                              f"stimworld_item_{item_id}", "reminders", item_id)
