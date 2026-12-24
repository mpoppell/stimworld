"""Access routes (api)
For: the API for accounts' levels, assigning tasks, places and things to accounts, and the Health mark.
Remember: only Everything accounts reach these; the doors refuse everyone else."""

from __future__ import annotations

from fastapi import APIRouter, Body

from ..access.accounts import Accounts
from ..engine import Engine
from ..work import ValidationError


def add(r: APIRouter, engine: Engine, fresh) -> None:
    accounts = Accounts(engine.db, engine.clock)

    def ends(kind: str, end_id: int) -> tuple[str, str]:
        if kind == "task":
            engine.work.item(end_id)
            return "task", "items"
        if kind == "thing":
            engine.register.thing(end_id)
            return "thing", "things"
        raise ValidationError("Only tasks, places and things")

    @r.patch("/accounts/{user_id}")
    async def set_level(user_id: str, payload: dict = Body(...)) -> dict:
        accounts.set_level(user_id, str(payload.get("level") or ""))
        await engine.changed("accounts")
        return fresh()

    @r.post("/assign")
    async def assign(payload: dict = Body(...)) -> dict:
        """{"kind": "task", "id": 3, "accounts": ["user id", ...]}: who it's assigned to, replacing what was there."""
        kind, _ = ends(str(payload.get("kind") or ""), int(payload.get("id") or 0))
        accounts.assign(kind, int(payload["id"]), list(payload.get("accounts") or []))
        await engine.changed("item")
        return fresh()

    @r.post("/health")
    async def health(payload: dict = Body(...)) -> dict:
        """{"kind": "task", "id": 3, "health": true}: mark it Health, or not."""
        kind, table = ends(str(payload.get("kind") or ""), int(payload.get("id") or 0))
        if kind == "task" and payload.get("health") and engine.work.item(int(payload["id"]))["source"] == "ha_todo":
            raise ValidationError("This task lives in a Home Assistant to-do list, which every account can see. "
                                  "Move it to a stream without a list first.")
        engine.db.run(f"UPDATE {table} SET health = ? WHERE id = ?", (1 if payload.get("health") else 0, int(payload["id"])))
        await engine.changed("item")
        return fresh()
