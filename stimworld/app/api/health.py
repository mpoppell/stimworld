"""Health routes (api)
For: copying your Wellbeing data into Stimworld, when it was last copied, and the week of side-by-side checks.
Remember: only Everything accounts reach these (the doors refuse the rest), and a copy is always of the account asking."""

from __future__ import annotations

from fastapi import APIRouter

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
