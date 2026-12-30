"""Timer and settings routes (api)
For: the API for the focus timer, streams, settings and the open task's layout.
Remember: settings are checked by Work.update_settings; a wrong value answers 422."""

from __future__ import annotations

from typing import Any

from fastapi import Body, HTTPException
from fastapi import APIRouter
from .. import appearance, task_layout
from ..access.current import user_id, viewer
from ..engine import Engine


def add(r: APIRouter, engine: Engine, fresh) -> None:
    # ----- timer -----

    @r.post("/blocks/move-rest")
    async def move_rest() -> dict:
        """The Move the rest button: today's missed blocks and earlier days' leftovers into free time from now, without the wait."""
        return {"moved": await engine.move_rest_now()}

    @r.post("/blocks/{item_id}/{answer}")
    async def blocks(item_id: int, answer: str) -> dict:
        """A time block's question answered on screen: start, skip, now (start early) or wait."""
        if answer not in ("start", "skip", "now", "wait"):
            raise HTTPException(400, "Unknown answer")
        try:
            await engine.block_action(f"BLOCK_{answer.upper()}_{item_id}")
        except LookupError as e:
            raise HTTPException(404, str(e))
        return {"ok": True}

    @r.post("/timer/{action}")
    async def timer(action: str, payload: dict | None = Body(None)) -> dict:
        done = await engine.timer_action(action, payload or {})
        return {**fresh(), **({"note": done["note"]} if done.get("note") else {})}

    # ----- streams and settings -----

    @r.post("/streams")
    async def stream_create(payload: dict = Body(...)) -> dict:
        engine.work.create_stream(payload)
        await engine.changed("streams")
        engine.sync_soon()
        return fresh()

    @r.patch("/streams/{stream_id}")
    async def stream_update(stream_id: int, payload: dict = Body(...)) -> dict:
        engine.work.update_stream(stream_id, payload)
        await engine.changed("streams")
        if "todo_entity" in payload:
            engine.sync_soon()
        return fresh()

    @r.post("/streams/order")
    async def stream_order(payload: dict = Body(...)) -> dict:
        engine.work.order_streams([int(i) for i in payload.get("ids") or []])
        await engine.changed("streams")
        return fresh()

    # ----- the open task's layout: your own, or everyone's (Everything accounts only) -----

    @r.put("/appearance")
    def appearance_set(payload: Any = Body(...)) -> dict:
        """The account's own text size, spacing and colours: a partial change, checked whole. Answers with the fresh state."""
        appearance.save(engine.db, user_id(), payload)
        return fresh()

    @r.put("/task-layout")
    def task_layout_set(payload: dict = Body(...)) -> dict:
        v = viewer()
        if payload.get("everyone") and v is not None and not v.everything:
            raise HTTPException(status_code=403, detail="Only an Everything account changes everyone's layout")
        task_layout.save(engine.db, user_id(), payload.get("layout"), bool(payload.get("everyone")))
        return fresh()

    @r.delete("/task-layout")
    def task_layout_reset() -> dict:
        """Back to everyone's layout."""
        task_layout.reset_mine(engine.db, user_id())
        return fresh()

    @r.patch("/settings")
    async def settings(payload: dict = Body(...)) -> dict:
        engine.work.update_settings(payload)
        if "asana" in payload and engine.asana.client:
            engine.asana.apply()
        if "gmail_bridge_url" in payload:
            engine.choose_gmail()
            if engine.email.gmail:
                await engine.sync_email()
        if "calendars" in payload:
            await engine.refresh_agenda()
        engine.holidays = {}
        await engine.refresh_presence()
        await engine.refresh_holiday()
        await engine.changed("settings")
        return fresh()

    @r.post("/notify-test")
    async def notify_test() -> dict:
        browsers, _phones = await engine.recipients(None)
        if not browsers and not engine.work.settings().get("notify_targets"):
            from ..work import ValidationError
            raise ValidationError("Switch on a browser or choose a phone first")
        await engine.route("Notifications are working", "Pomodoro and reminder alerts will look like this.",
                           [], "stimworld_test", everywhere=True)
        return fresh()

    @r.get("/email/bridge-script")
    def bridge_script() -> dict:
        """The Gmail script to paste into Google Apps Script, with this install's key in it."""
        from ..gmail_bridge import script_for
        return {"script": script_for(engine.db)}

    @r.post("/email/sync")
    async def email_sync() -> dict:
        if not engine.email.gmail:
            from ..work import ValidationError
            raise ValidationError("Set up Gmail first: paste your script's web app address in Settings → Email")
        await engine.sync_email()
        st = engine.email.status()["gmail"]
        if not st.get("ok"):
            from ..work import ValidationError
            raise ValidationError(st.get("error") or "Couldn't check Gmail")
        return fresh(message=f"Checked Gmail: {st.get('starred', 0)} starred")
