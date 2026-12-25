"""Health routes (api)
For: copying your Wellbeing data into Stimworld, when it was last copied, the side-by-side checks, taking over, handing back and switching Wellbeing off.
Remember: only Everything accounts reach these (the doors refuse the rest), and a copy is always of the account asking."""

from __future__ import annotations

from fastapi import APIRouter, Body

from ..access.current import user_id
from ..engine import Engine
from ..work import ValidationError


def add(r: APIRouter, engine: Engine, fresh) -> None:
    @r.get("/health/copy")
    def copy_status() -> dict:
        compare = getattr(engine, "health_compare", None)
        return {"status": engine.health_copy.status(), "compare": compare.status() if compare else None}

    @r.post("/health/copy")
    async def copy_now() -> dict:
        who = user_id()
        if not who or who == "dev":
            raise ValidationError("Open Stimworld from Home Assistant to copy your own Wellbeing data")
        status = await engine.health_copy.copy(who)
        engine.compare_health()
        await engine.changed("health")
        return {"status": status}

    def me() -> str:
        who = user_id()
        if not who or who == "dev":
            raise ValidationError("Open Stimworld from Home Assistant to do this for your own health log")
        return who

    def owner_status() -> dict:
        o = engine.health_owner
        compare = getattr(engine, "health_compare", None)
        return {"state": o.state(), **o.ready(compare.status() if compare else None), "can_hand_back": o.can_hand_back()}

    @r.get("/health/owner")
    def owner() -> dict:
        return owner_status()

    @r.post("/health/takeover")
    async def take_over(payload: dict = Body(default={})) -> dict:
        who = me()
        if not owner_status()["ready"] and not payload.get("confirm_early"):
            raise ValidationError("The side-by-side check hasn't matched for two days yet. Confirm to take over anyway.")
        await engine.health_owner.take_over(engine.health_copy, who)
        await engine.health_owner_changed()
        return owner_status()

    @r.post("/health/handback")
    async def hand_back() -> dict:
        await engine.health_owner.hand_back(engine.health_copy, me())
        await engine.health_owner_changed()
        return owner_status()

    @r.post("/health/switch-off")
    async def switch_off() -> dict:
        me()
        result = await engine.health_owner.switch_off(engine.ha)
        await engine.changed("health")
        return {**owner_status(), "result": result}
