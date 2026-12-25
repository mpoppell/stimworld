"""Health from Home Assistant (health)
For: what Home Assistant may ask of Health, with the integration's key: the dashboard card, logging a dose (the card's Log button and Assist), the next dose (Assist), and the Awake switch (who it's for, up, back asleep).
Remember: Home Assistant names the account; only an Everything account gets anything, and everyone else gets {"allowed": false}.
Logging waits until Stimworld has the log (409)."""

from __future__ import annotations

from fastapi import Body, FastAPI

from ..access.accounts import Accounts
from ..db import Conflict, NotFound
from . import edits
from .card import card

WAIT = "Health takes over from Wellbeing in Settings → Health"
NO = {"allowed": False}


def add_routes(app: FastAPI, engine) -> None:
    def allowed(user_id: str) -> bool:
        return bool(user_id) and Accounts(engine.db, engine.clock).level(user_id) == "everything"

    @app.get("/api/integration/health/card")
    def health_card(user_id: str = "") -> dict:
        if not allowed(user_id):
            return NO
        return {**card(engine.health()), "open": f"{engine.panel_path}#/health" if engine.panel_path else None}

    @app.get("/api/integration/health/next")
    def next_dose(user_id: str = "") -> dict:
        if not allowed(user_id):
            return NO
        h = engine.health() or {"doses": [], "medicines": []}
        names = {m["id"]: m["name"] for m in h["medicines"]}
        waiting = [d for d in h["doses"] if d["status"] in ("due", "later")]
        first = next((d for d in waiting if d["status"] == "due"), waiting[0] if waiting else None)
        return {"allowed": True, "next": {"name": names.get(first["medicine_id"], "your medicine"), "time": first["time"],
                                          "due": first["status"] == "due"} if first else None}

    @app.post("/api/integration/health/log")
    async def log(payload: dict = Body(default={})) -> dict:
        if not allowed(str(payload.get("user_id") or "")):
            return NO
        engine._sync_runner()
        if not engine.health_runner:
            raise Conflict(WAIT)
        he, h = engine.health_runner.engine, engine.health()
        want = str(payload.get("medicine") or "").strip().lower()
        meds = {m["id"]: m for m in h["medicines"]}
        if want:
            med = next((m for m in h["medicines"] if m["name"].lower() == want), None) \
                or next((m for m in h["medicines"] if want in m["name"].lower()), None)
            if not med:
                raise NotFound(f"No medicine called {payload.get('medicine')}")
            dose = next((d for d in h["doses"] if d["medicine_id"] == med["id"] and d["status"] in ("due", "later")), None)
        else:
            waiting = [d for d in h["doses"] if d["status"] in ("due", "later")]
            dose = next((d for d in waiting if d["status"] == "due"), waiting[0] if waiting else None)
            if not dose:
                raise NotFound("No dose is waiting today")
            med = meds[dose["medicine_id"]]
        if dose:
            await edits.answer_dose(he, dose["id"], "taken")
        else:
            await edits.log_medicine(he, med["id"])
        await engine.changed("health")
        return {"allowed": True, "logged": med["name"], "named": bool(want)}


def _when(engine, value, today_only: bool):
    """An optional ISO time from Home Assistant: now when missing, never in the future, and (for waking) today."""
    from datetime import datetime

    from ..work import ValidationError
    now = engine.clock()
    if not value:
        return now
    try:
        at = datetime.fromisoformat(str(value))
    except ValueError:
        raise ValidationError("at must be a date and time") from None
    if at.tzinfo is None:
        at = at.replace(tzinfo=engine.tz)
    at = min(at, now)
    if today_only and at.astimezone(engine.tz).date() != now.astimezone(engine.tz).date():
        raise ValidationError("at must be today")
    return at


def add_awake_routes(app: FastAPI, engine) -> None:
    """For the Awake switch, once it comes from Stimworld's integration: who it's for, and when they're up or back asleep."""
    from ..work import ValidationError

    def runner_engine():
        engine._sync_runner()
        if not engine.health_runner:
            raise Conflict(WAIT)
        return engine.health_runner.engine

    def person(he, user_id: str) -> dict:
        user = next((u for u in he.db.list_users() if u["id"] == user_id), None)
        if not user:
            raise NotFound("No such person in the health log")
        devices = (he.get_person(user_id).get("devices") or [])
        return {"user_id": user_id, "name": user.get("display_name") or user.get("username") or user_id, "delivery": {"devices": devices}}

    @app.get("/api/integration/health/people")
    def people() -> dict:
        engine._sync_runner()
        if not engine.health_runner:
            return {"people": {}}
        he = engine.health_runner.engine
        return {"people": {u["id"]: person(he, u["id"]) for u in he.db.list_users()}}

    @app.post("/api/integration/health/wake")
    async def wake(payload: dict = Body(default={})) -> dict:
        he = runner_engine()
        p = person(he, str(payload.get("user_id") or ""))
        source = str(payload.get("source") or "home assistant").strip()[:40] or "home assistant"
        he.mark_awake(p["user_id"], _when(he, payload.get("at"), True), source)
        await he.tick()
        await engine.changed("health")
        return p

    @app.post("/api/integration/health/asleep")
    async def asleep(payload: dict = Body(default={})) -> dict:
        he = runner_engine()
        p = person(he, str(payload.get("user_id") or ""))
        he.back_to_sleep(p["user_id"], _when(he, payload.get("at"), False))
        await he.tick()
        await engine.changed("health")
        return p

    @app.post("/api/integration/health/wake_source")
    def wake_source(payload: dict = Body(default={})) -> dict:
        he = runner_engine()
        p = person(he, str(payload.get("user_id") or ""))
        entity_id = payload.get("entity_id")
        if entity_id is not None and not (isinstance(entity_id, str) and entity_id.startswith("switch.")):
            raise ValidationError("entity_id must be a switch")
        he.set_wake_source(p["user_id"], entity_id)
        return p
