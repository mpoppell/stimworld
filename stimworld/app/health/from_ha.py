"""Health from Home Assistant (health)
For: what Home Assistant may ask of Health, with the integration's key: the dashboard card, logging a dose (the card's Log button and Assist), and the next dose (Assist).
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
