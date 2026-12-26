"""Task views routes (api)
For: saving, changing and removing the saved views of tasks on the Streams page.
Remember: these are for Everything accounts only (closed to others in access/doors.py); the Blueprint's views are in blueprint.py."""

from __future__ import annotations

from fastapi import APIRouter, Body

from ..engine import Engine
from ..saved_views import SavedViews


def add(r: APIRouter, engine: Engine, fresh) -> None:
    views = SavedViews(engine.db, "task_views")

    @r.post("/task-views")
    async def task_view_add(payload: dict = Body(...)) -> dict:
        v = views.save(payload)
        await engine.changed("settings")
        return fresh(view=v)

    @r.patch("/task-views/{view_id}")
    async def task_view_update(view_id: str, payload: dict = Body(...)) -> dict:
        v = views.save(payload, view_id)
        await engine.changed("settings")
        return fresh(view=v)

    @r.delete("/task-views/{view_id}")
    async def task_view_remove(view_id: str) -> dict:
        views.remove(view_id)
        await engine.changed("settings")
        return fresh()
