"""Asking (engine)
For: asking on the phone and on Today whether a task waiting on a meeting can go ahead, once the meeting ends.
Remember: only Everything accounts see the questions; the phone's answer and Today's card both go through answer_meeting."""

from __future__ import annotations

from .basics import ACTION_PREFIX, log

READY, WAIT = "MET_READY_", "MET_WAIT_"


class AskingPart:
    async def check_meeting_asks(self) -> bool:
        due = self.work.connections.due_asks(self.clock())
        for r in due:
            try:
                await self.notify("Meeting ended", f"{r['meeting_title']} has ended. Can {r['task_title']} go ahead?",
                                  [{"action": f"{ACTION_PREFIX}{READY}{r['id']}", "title": "Ready"},
                                   {"action": f"{ACTION_PREFIX}{WAIT}{r['id']}", "title": "Still waiting"}],
                                  f"stimworld_met_{r['id']}", "reminders", r["a_id"])
            except Exception as err:  # noqa: BLE001
                log.info("Couldn't ask about %s: %s", r["meeting_title"], err)
        return bool(due)

    async def answer_meeting(self, connection_id: int, ready: bool) -> None:
        item_id = self.work.connections.answer_ask(connection_id, ready)
        if ready:
            self.work.links._release_if_free(item_id, notify=False)
        await self.clear_notification(f"stimworld_met_{connection_id}")
        await self.changed("item")

    async def meeting_action(self, verb: str) -> bool:
        for prefix, ready in ((READY, True), (WAIT, False)):
            if verb.startswith(prefix):
                await self.answer_meeting(int(verb[len(prefix):]), ready)
                return True
        return False
