"""API (api)
For: the screens' API. Every change returns the fresh state, so the screen that made it redraws straight away; other open screens hear about it on /api/stream.
Remember: add a route to the file for its area, not here."""

from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse

from ..access.current import viewer
from ..access.doors import check
from ..access.viewer import Viewer
from ..engine import Engine
from .. import game


from . import access, asana, blueprint, health, health_edits, landfall, settings, tasks, views


def build_router(engine: Engine) -> APIRouter:
    async def door(request: Request) -> None:
        await check(request, engine)

    r = APIRouter(prefix="/api", dependencies=[Depends(door)])

    def fresh(**extra) -> dict:
        return {**(viewer() or Viewer("everything")).filter_state(engine, engine.state()), **extra}

    @r.get("/state")
    def state() -> dict:
        return fresh()

    @r.get("/stream")
    async def stream(request: Request) -> StreamingResponse:
        """Server-sent events: 'change' whenever the state moves on. The screen then fetches /api/state."""
        q = engine.subscribe()

        async def events():
            try:
                yield f"event: hello\ndata: {engine.version}\n\n"
                while True:
                    if await request.is_disconnected():
                        break
                    try:
                        version = await asyncio.wait_for(q.get(), timeout=20)
                        yield f"event: change\ndata: {version}\n\n"
                    except asyncio.TimeoutError:
                        yield ": keepalive\n\n"
            finally:
                engine.unsubscribe(q)

        return StreamingResponse(events(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

    # ----- context -----

    @r.post("/context")
    async def set_context(payload: dict = Body(...)) -> dict:
        await engine.set_context(str(payload.get("context") or ""))
        return fresh()

    tasks.add(r, engine, fresh)
    access.add(r, engine, fresh)
    health.add(r, engine, fresh)
    health_edits.add(r, engine, fresh)
    blueprint.add(r, engine, fresh)
    settings.add(r, engine, fresh)
    asana.add(r, engine, fresh)
    landfall.add(r, engine, fresh)
    views.add(r, engine, fresh)

    return r


def dumps(data) -> str:
    return json.dumps(data, separators=(",", ":"))
