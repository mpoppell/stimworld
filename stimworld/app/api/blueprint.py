"""Blueprint routes (api)
For: the API for places and things, their fields, views, ties and imports.
Remember: every change returns fresh(), so the screen that made it redraws straight away."""

from __future__ import annotations

from fastapi import Body
from fastapi import HTTPException
from fastapi import APIRouter
from ..engine import Engine


def add(r: APIRouter, engine: Engine, fresh) -> None:
    # ----- the register (Blueprint) -----

    @r.post("/things")
    async def thing_create(payload: dict = Body(...)) -> dict:
        thing = engine.register.create(payload)
        await engine.changed("register")
        return fresh(thing=thing)

    @r.patch("/things/{thing_id}")
    async def thing_update(thing_id: int, payload: dict = Body(...)) -> dict:
        thing = engine.register.update(thing_id, payload)
        await engine.changed("register")
        return fresh(thing=thing)

    @r.delete("/things/{thing_id}")
    async def thing_delete(thing_id: int) -> dict:
        gone = engine.register.delete(thing_id)
        await engine.changed("register")
        return fresh(message=f"Removed {gone['name']}")

    @r.post("/ties")
    async def tie_add(payload: dict = Body(...)) -> dict:
        engine.register.tie(payload)
        await engine.changed("register")
        return fresh()

    @r.delete("/ties/{tie_id}")
    async def tie_remove(tie_id: int) -> dict:
        engine.register.untie(tie_id)
        await engine.changed("register")
        return fresh()

    @r.post("/register/fields")
    async def field_add(payload: dict = Body(...)) -> dict:
        field = engine.register.add_field(payload)
        await engine.changed("register")
        return fresh(field=field)

    @r.patch("/register/fields/{key}")
    async def field_update(key: str, payload: dict = Body(...)) -> dict:
        engine.register.update_field(key, payload)
        await engine.changed("register")
        return fresh()

    @r.patch("/register/columns/{key}")
    async def column_rename(key: str, payload: dict = Body(...)) -> dict:
        engine.register.rename_column(key, payload.get("label"))
        await engine.changed("register")
        return fresh()

    @r.delete("/register/fields/{key}")
    async def field_remove(key: str) -> dict:
        engine.register.remove_field(key)
        await engine.changed("register")
        return fresh()

    @r.post("/files")
    async def file_add(payload: dict = Body(...)) -> dict:
        made = await engine.files.add(payload)
        await engine.changed("register")
        return fresh(file=made)

    @r.get("/files/{file_id}/thumb")
    def file_thumb(file_id: int):
        from fastapi.responses import FileResponse
        path = engine.files.thumb_path(file_id)
        if not path.exists():
            raise HTTPException(status_code=404, detail="No thumbnail")
        return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=86400"})

    @r.delete("/files/{file_id}")
    async def file_remove(file_id: int) -> dict:
        gone = await engine.files.remove(file_id)
        await engine.changed("register")
        return fresh(message=f"Removed {gone['name']}")

    @r.post("/register/views")
    async def view_add(payload: dict = Body(...)) -> dict:
        v = engine.register.save_view(payload)
        await engine.changed("register")
        return fresh(view=v)

    @r.patch("/register/views/{view_id}")
    async def view_update(view_id: str, payload: dict = Body(...)) -> dict:
        v = engine.register.save_view(payload, view_id)
        await engine.changed("register")
        return fresh(view=v)

    @r.delete("/register/views/{view_id}")
    async def view_remove(view_id: str) -> dict:
        engine.register.remove_view(view_id)
        await engine.changed("register")
        return fresh()

    @r.post("/rules")
    async def rule_add(payload: dict = Body(...)) -> dict:
        rule = engine.rules.add(payload)
        made = await engine.run_rules(force=True)
        await engine.changed("rules")
        return fresh(rule=rule, made=made)

    @r.patch("/rules/{rule_id}")
    async def rule_update(rule_id: str, payload: dict = Body(...)) -> dict:
        rule = engine.rules.update(rule_id, payload)
        made = await engine.run_rules(force=True)
        await engine.changed("rules")
        return fresh(rule=rule, made=made)

    @r.delete("/rules/{rule_id}")
    async def rule_remove(rule_id: str) -> dict:
        engine.rules.remove(rule_id)
        await engine.changed("rules")
        return fresh()

    @r.post("/register/import")
    async def register_import(payload: dict = Body(...)) -> dict:
        result = engine.register.import_records(payload)
        await engine.changed("register")
        return {"result": result}

    @r.get("/archive")
    def archive() -> list[dict]:
        return engine.work.archived()

    @r.get("/activity")
    def activity() -> list[dict]:
        return engine.work.activity(200)
