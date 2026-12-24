"""Syncing (engine)
For: when to-do lists, email, Asana and calendars are read again.
Remember: the _soon methods wait a moment so a burst of changes syncs once."""

from __future__ import annotations

from datetime import timedelta
import asyncio
from .basics import log


class SyncPart:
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
        from ..agenda import google_calendar_id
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

    async def _asana_mirror(self, kind: str, item_id: int, target_id: int, adding: bool) -> bool:
        from ..asana import AsanaError
        from ..work import ValidationError
        try:
            return await self.asana.mirror_link(kind, item_id, target_id, adding)
        except AsanaError as err:
            raise ValidationError(f"Asana didn't take that change: {err}") from err
