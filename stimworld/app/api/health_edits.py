"""Health change routes (api)
For: the routes behind every Health action on screen: doses, medicines, schedule, supply, check-in, nights, records and Health settings.
Remember: Everything accounts only (the doors refuse the rest), and each refuses with 409 until Stimworld has the log."""

from __future__ import annotations

from fastapi import APIRouter, Body

from ..engine import Engine
from ..health import edits
from ..db import Conflict

WAIT = "Health takes over from Wellbeing in Settings → Health"


def add(r: APIRouter, engine: Engine, fresh) -> None:
    def hx():
        engine._sync_runner()
        if not engine.health_runner:
            raise Conflict(WAIT)
        return engine.health_runner.engine

    async def done() -> dict:
        await engine.changed("health")
        return {"health": engine.health()}

    @r.post("/health/doses/{dose_id}")
    async def answer_dose(dose_id: int, payload: dict = Body(default={})) -> dict:
        await edits.answer_dose(hx(), dose_id, str(payload.get("verb") or ""))
        return await done()

    @r.post("/health/medicines/{tracker_id}/log")
    async def log_medicine(tracker_id: int, payload: dict = Body(default={})) -> dict:
        await edits.log_medicine(hx(), tracker_id, payload.get("quantity"))
        return await done()

    @r.post("/health/medicines/{tracker_id}/refill")
    async def refill(tracker_id: int, payload: dict = Body(default={})) -> dict:
        edits.refill(hx(), tracker_id, payload)
        return await done()

    @r.put("/health/medicines/{tracker_id}")
    async def change_medicine(tracker_id: int, payload: dict = Body(default={})) -> dict:
        edits.change_medicine(hx(), tracker_id, payload)
        return await done()

    @r.put("/health/medicines/{tracker_id}/schedule")
    async def change_schedule(tracker_id: int, payload: dict = Body(default={})) -> dict:
        await edits.change_schedule(hx(), tracker_id, payload)
        return await done()

    @r.put("/health/medicines/{tracker_id}/supply")
    async def change_supply(tracker_id: int, payload: dict = Body(default={})) -> dict:
        edits.change_supply(hx(), tracker_id, payload)
        return await done()

    @r.post("/health/checkin")
    async def checkin(payload: dict = Body(default={})) -> dict:
        await edits.answer_checkin(hx(), str(payload.get("key") or ""), payload.get("chosen"))
        return await done()

    @r.put("/health/nights/{night}")
    async def set_night(night: str, payload: dict = Body(default={})) -> dict:
        edits.set_night(hx(), night, payload)
        return await done()

    @r.delete("/health/nights/{night}")
    async def remove_night(night: str) -> dict:
        edits.remove_night(hx(), night)
        return await done()

    @r.put("/health/settings")
    async def change_settings(payload: dict = Body(default={})) -> dict:
        edits.change_settings(hx(), payload)
        return await done()

    @r.post("/health/records")
    async def add_record(payload: dict = Body(default={})) -> dict:
        item = edits.add_record(hx(), payload)
        await engine.changed("health")
        return item

    @r.put("/health/records/{item_id}")
    async def change_record(item_id: int, payload: dict = Body(default={})) -> dict:
        edits.change_record(hx(), item_id, payload)
        return await done()

    @r.delete("/health/records/{item_id}")
    async def remove_record(item_id: int) -> dict:
        edits.remove_record(hx(), item_id)
        return await done()
