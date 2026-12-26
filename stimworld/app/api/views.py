"""Views routes (api)
For: making, changing, ordering and removing the views of the tab row.
Remember: these are for Everything accounts only (closed to others in access/doors.py). Deleting a built-in resets it."""

from __future__ import annotations

from fastapi import APIRouter, Body

from ..engine import Engine
from ..views_list import ViewsList


def add(r: APIRouter, engine: Engine, fresh) -> None:
    views = ViewsList(engine.db)

    @r.post("/views")
    async def view_add(payload: dict = Body(...)) -> dict:
        v = views.make(payload)
        await engine.changed("settings")
        return fresh(view=v)

    @r.put("/views/order")
    async def view_order(payload: dict = Body(...)) -> dict:
        views.reorder(list(payload.get("ids") or []))
        await engine.changed("settings")
        return fresh()

    @r.patch("/views/{view_id}")
    async def view_update(view_id: str, payload: dict = Body(...)) -> dict:
        v = views.change(view_id, payload)
        await engine.changed("settings")
        return fresh(view=v)

    @r.delete("/views/{view_id}")
    async def view_remove(view_id: str) -> dict:
        views.remove(view_id)
        await engine.changed("settings")
        return fresh()
