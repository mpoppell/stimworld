"""Landfall and setup routes (api)
For: the API for the Landfall valley, its water meter, and the choices Settings offers from Home Assistant.
Remember: the valley's own code is in stimworld/web/src/valley; these routes only pass data."""

from __future__ import annotations

from fastapi import Body
from fastapi import HTTPException
from fastapi import APIRouter
from .. import replay, game
from ..access.current import viewer
from ..access.doors import filter_game
from ..engine import Engine


def add(r: APIRouter, engine: Engine, fresh) -> None:
    # ----- Landfall valley, the game view -----

    @r.get("/game")
    async def game_view() -> dict:
        """The valley's live data: today's tasks as buildings, stream progress, supplies earned and readings."""
        return filter_game(engine, viewer(), await game.game_view(engine))

    @r.get("/wellbeing/water")
    async def water_get() -> dict:
        """Today's water from the Wellbeing Tracker, for the water meter on Today and in the valley."""
        return {"water": await game.water_now(engine)}

    @r.post("/wellbeing/water")
    async def water_add(body: dict = Body(default={})) -> dict:
        try:
            amount = float(body.get("amount", 1))
        except (TypeError, ValueError):
            raise HTTPException(status_code=422, detail="How much water? Give a number") from None
        if not 0 < amount <= 20:
            raise HTTPException(status_code=422, detail="How much water? Give a number from 1 to 20")
        if not await game.log_water(engine, int(amount) if amount == int(amount) else amount):
            raise HTTPException(status_code=422, detail="Wellbeing didn't take that")
        return {"water": await game.water_now(engine)}

    @r.post("/game/dose")
    async def game_dose(body: dict) -> dict:
        """Log a dose as taken (body: {"tracker": id}) or snooze its reminder (body: {"reminder": id, "answer": "snooze"})."""
        if body.get("answer") == "snooze" and body.get("reminder"):
            ok = await game.snooze_dose(engine, int(body["reminder"]))
        else:
            ok = await game.log_dose(engine, int(body.get("tracker") or 0))
        if not ok:
            raise HTTPException(status_code=422, detail="Wellbeing didn't take that")
        return filter_game(engine, viewer(), await game.game_view(engine))

    @r.post("/game/restart")
    async def game_restart() -> dict:
        game.restart(engine.db, engine.clock())
        await engine.changed("game")
        return filter_game(engine, viewer(), await game.game_view(engine))

    @r.get("/game/doc/{path:path}")
    def game_doc(path: str) -> dict:
        return game.get_doc(engine.db, path)

    @r.put("/game/doc/{path:path}")
    def game_doc_set(path: str, payload: dict = Body(...)) -> dict:
        before = game.get_doc(engine.db, path)["data"] if path.strip("/") == "layout/valley" else None
        saved = game.set_doc(engine.db, path, payload)
        if path.strip("/") == "layout/valley" and (added := replay.built_between(before, payload)):
            engine.work.log("valley_built", None, added)  # replayed in the week's review
        return saved

    @r.get("/game/replay")
    def game_replay(week: str | None = None) -> dict:
        """A week replayed in the valley: what was finished and when, focus, slips, builds, and the summary."""
        return replay.week_replay(engine, viewer(), week)

    @r.get("/ha/options")
    async def ha_options() -> dict:
        """Choices for Settings: to-do lists, notify services, people, calendars, speakers and voices in Home Assistant."""
        states = await engine.ha.get_states()
        services = await engine.ha.get_services()
        notify = []
        for domain in services:
            if domain.get("domain") == "notify":
                notify = sorted(f"notify.{name}" for name in (domain.get("services") or {})
                                if name not in ("send_message", "persistent_notification"))
        def pick(prefix: str) -> list[dict]:
            return sorted(({"entity_id": s["entity_id"],
                            "name": (s.get("attributes") or {}).get("friendly_name") or s["entity_id"]}
                           for s in states if s["entity_id"].startswith(prefix)), key=lambda x: x["name"].lower())
        zones = pick("zone.")
        browsers = [{"entity_id": b["entity_id"], "name": b["name"]} for b in await engine.browsers(fresh=True)]
        notify = [n for n in notify if n not in {b["entity_id"] for b in browsers}]  # a browser isn't a phone
        return {"todo": pick("todo."), "notify": notify, "browsers": browsers, "person": pick("person.") + pick("device_tracker."),
                "calendar": pick("calendar."), "zones": [z["name"] for z in zones],
                "speaker": pick("media_player."), "tts": pick("tts.")}
