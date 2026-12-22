"""The screens' API. Every change returns the fresh state, so the screen that made it redraws
straight away; other open screens hear about it on /api/stream."""

from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, Body, HTTPException, Request
from fastapi.responses import StreamingResponse

from .engine import Engine
from . import game


def build_router(engine: Engine) -> APIRouter:
    r = APIRouter(prefix="/api")

    def fresh(**extra) -> dict:
        return {**engine.state(), **extra}

    @r.get("/state")
    def state() -> dict:
        return engine.state()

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

    # ----- items -----

    @r.post("/items")
    async def create(payload: dict = Body(...)) -> dict:
        item = await engine.item_create(payload)
        return fresh(item=item)

    @r.post("/quick-add")
    async def quick_add(payload: dict = Body(...)) -> dict:
        extra = {k: payload.get(k) for k in ("streams", "planned_day", "focus") if payload.get(k)}
        item = await engine.quick_add(str(payload.get("text") or ""), payload.get("context"), extra)
        return fresh(item=item)

    @r.post("/quick-add/preview")
    def preview(payload: dict = Body(...)) -> dict:
        return engine.work.parse_quick(str(payload.get("text") or ""), payload.get("context"))

    @r.post("/plan")
    async def plan(payload: dict = Body(...)) -> dict:
        """Times for several tasks on one day: {"day": "2026-12-08", "slots": [{"item": 1, "time": "10:30"}]}."""
        engine.work.set_plan(payload.get("day"), list(payload.get("slots") or []))
        await engine.changed("item")
        return fresh()

    @r.post("/links")
    async def link_add(payload: dict = Body(...)) -> dict:
        """Connect two tasks (or a task to a calendar event): kind is subtask, dependency, leads_to or linked."""
        await engine.link_add(payload)
        return fresh()

    @r.delete("/links/{link_id}")
    async def link_remove(link_id: int) -> dict:
        await engine.link_remove(link_id)
        return fresh()

    @r.post("/connections")
    async def connection_add(payload: dict = Body(...)) -> dict:
        """Connect a task, thing or meeting (a) to another (b), or to a new one: b {new, title}."""
        return fresh(**await engine.connect(payload))

    @r.patch("/connections/{connection_id}")
    async def connection_change(connection_id: int, payload: dict = Body(...)) -> dict:
        return fresh(**await engine.connection_change(connection_id, payload))

    @r.delete("/connections/{connection_id}")
    async def connection_remove(connection_id: int) -> dict:
        await engine.connection_remove(connection_id)
        return fresh()

    @r.get("/connect/search")
    def connect_search(request: Request) -> dict:
        p = request.query_params
        return engine.work.connections.search(p.get("from") or "", p.get("q") or "")

    @r.get("/outline/{kind}/{end_id}")
    def outline(kind: str, end_id: int, request: Request) -> dict:
        p = request.query_params
        seen = [x for x in (p.get("seen") or "").split(",") if x]
        return engine.work.connections.outline((kind, end_id), p.get("from") or None, seen)

    @r.post("/things/from-task/{item_id}")
    async def thing_from_task(item_id: int) -> dict:
        thing = engine.register.thing_from_task(item_id)
        await engine.changed("item")
        return fresh(thing=thing)

    @r.post("/meetings")
    async def meeting_add(payload: dict = Body(...)) -> dict:
        """A new meeting by name (not booked yet), or the one for a calendar event: that occasion, or
        every one of it (event_id, every)."""
        m = engine.work.meetings
        if payload.get("event_id"):
            event = next((e for e in engine.agenda.events + m.ahead if e["id"] == payload["event_id"]), None)
            if not event:
                from .work import ValidationError
                raise ValidationError("That event isn't on your calendar any more")
            meeting = m.for_event(event, every=bool(payload.get("every")))
            m.refresh(engine.agenda.events)  # so the agenda's events know their meeting now
        else:
            meeting = m.create(payload.get("title"), every=bool(payload.get("every")))
        return fresh(meeting=meeting)

    @r.get("/meetings/{meeting_id}")
    def meeting_get(meeting_id: int) -> dict:
        m = engine.work.meetings
        meeting = m.get(meeting_id)
        return {"meeting": {**meeting, "sub": m.sub(meeting)}, "suggestions": m.suggestions(meeting_id),
                "connections": engine.work.connections.for_end(("meeting", meeting_id))}

    @r.post("/meetings/{meeting_id}/match")
    async def meeting_match(meeting_id: int, payload: dict = Body(...)) -> dict:
        m = engine.work.meetings
        event = next((e for e in m.ahead + engine.agenda.events if e["id"] == payload.get("event_id")), None)
        if not event:
            from .work import ValidationError
            raise ValidationError("That event isn't on your calendar any more")
        meeting = m.match(meeting_id, event, every=bool(payload.get("every")))
        await engine.changed("item")
        return fresh(meeting=meeting)

    @r.patch("/items/{item_id}")
    async def update(item_id: int, payload: dict = Body(...)) -> dict:
        item = await engine.item_update(item_id, payload)
        return fresh(item=item)

    @r.post("/items/{item_id}/markers")
    async def markers(item_id: int, payload: dict = Body(...)) -> dict:
        item = await engine.item_markers(item_id, payload)
        return fresh(item=item)

    @r.post("/items/{item_id}/where")
    async def item_where(item_id: int, payload: dict = Body(...)) -> dict:
        item = engine.register.set_where(item_id, payload.get("thing_id"))
        await engine.changed("item")
        return fresh(item=item)

    @r.post("/items/{item_id}/{action}")
    async def item_action(item_id: int, action: str) -> dict:
        if action not in ("complete", "reopen", "archive", "delete"):
            from .work import ValidationError
            raise ValidationError("Unknown action")
        item = await engine.item_action(item_id, action)
        return fresh(item=item)

    @r.post("/order")
    async def order(payload: dict = Body(...)) -> dict:
        item = await engine.item_move(int(payload["item_id"]), payload.get("before_id"), payload.get("after_id"))
        return fresh(item=item)

    @r.post("/undo")
    async def undo() -> dict:
        result = await engine.undo()
        return fresh(message=f"Undone: {result['label']}")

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

    # ----- timer -----

    @r.post("/timer/{action}")
    async def timer(action: str, payload: dict | None = Body(None)) -> dict:
        await engine.timer_action(action, payload or {})
        return fresh()

    # ----- streams and settings -----

    @r.post("/streams")
    async def stream_create(payload: dict = Body(...)) -> dict:
        engine.work.create_stream(payload)
        await engine.changed("streams")
        engine.sync_soon()
        return fresh()

    @r.patch("/streams/{stream_id}")
    async def stream_update(stream_id: int, payload: dict = Body(...)) -> dict:
        engine.work.update_stream(stream_id, payload)
        await engine.changed("streams")
        if "todo_entity" in payload:
            engine.sync_soon()
        return fresh()

    @r.post("/streams/order")
    async def stream_order(payload: dict = Body(...)) -> dict:
        engine.work.order_streams([int(i) for i in payload.get("ids") or []])
        await engine.changed("streams")
        return fresh()

    @r.patch("/settings")
    async def settings(payload: dict = Body(...)) -> dict:
        engine.work.update_settings(payload)
        if "asana" in payload and engine.asana.client:
            engine.asana.apply()
        if "gmail_bridge_url" in payload:
            engine.choose_gmail()
            if engine.email.gmail:
                await engine.sync_email()
        if "calendars" in payload:
            await engine.refresh_agenda()
        engine.holidays = {}
        await engine.refresh_presence()
        await engine.refresh_holiday()
        await engine.changed("settings")
        return fresh()

    @r.post("/notify-test")
    async def notify_test() -> dict:
        if not engine.work.settings().get("notify_targets"):
            from .work import ValidationError
            raise ValidationError("Choose a phone to send to first")
        await engine.notify("Stimworld", "Notifications are working. Pomodoro and reminder alerts will look like this.",
                            [], "stimworld_test", "test")
        return fresh()

    @r.get("/email/bridge-script")
    def bridge_script() -> dict:
        """The Gmail script to paste into Google Apps Script, with this install's key in it."""
        from .gmail_bridge import script_for
        return {"script": script_for(engine.db)}

    @r.post("/email/sync")
    async def email_sync() -> dict:
        if not engine.email.gmail:
            from .work import ValidationError
            raise ValidationError("Set up Gmail first: paste your script's web app address in Settings → Email")
        await engine.sync_email()
        st = engine.email.status()["gmail"]
        if not st.get("ok"):
            from .work import ValidationError
            raise ValidationError(st.get("error") or "Couldn't check Gmail")
        return fresh(message=f"Checked Gmail: {st.get('starred', 0)} starred")

    # ----- Asana -----

    def _asana_ready():
        from .work import ValidationError
        if not engine.asana.client:
            raise ValidationError("Add your Asana token in the app's Configuration tab first")

    @r.post("/asana/token")
    async def asana_token(payload: dict = Body(...)) -> dict:
        """Paste a personal access token: it's checked with Asana before it's kept."""
        from .asana import AsanaClient, AsanaError
        from .work import ValidationError
        token = str(payload.get("token") or "").strip()
        if len(token) < 20 or " " in token:
            raise ValidationError("That doesn't look like an Asana token. Copy the whole token from Asana and paste it here.")
        client = engine.make_asana(token)
        try:
            me = await client.me()
        except AsanaError as err:
            await client.close()
            raise ValidationError(str(err)) from err
        engine.db.kv_set("asana_token", token)
        await engine.asana.connect(client, "app")
        engine.db.kv_set("asana_status", None)
        await engine.sync_asana(full=True)
        await engine.changed("asana")
        return fresh(asana_me={"name": me.get("name"), "workspaces": [w.get("name") for w in me.get("workspaces") or []]})

    @r.delete("/asana/token")
    async def asana_disconnect() -> dict:
        from .work import ValidationError
        if engine.asana.token_source == "config":
            raise ValidationError("This token is set in Home Assistant: Settings → Apps → Stimworld → Configuration. "
                                  "Clear asana_token there and restart Stimworld.")
        engine.work.update_settings({"asana": {"enabled": False}})
        engine.asana.apply()  # Asana's tasks leave your lists
        engine.db.kv_set("asana_token", None)
        await engine.asana.connect(None, None)
        await engine.changed("asana")
        return fresh(message="Asana disconnected. Its tasks have left your lists.")

    @r.post("/setup/dismiss")
    async def setup_dismiss(payload: dict | None = Body(None)) -> dict:
        engine.db.kv_set("setup_dismissed", not (payload or {}).get("show"))
        await engine.changed("setup")
        return fresh()

    @r.post("/asana/refresh")
    async def asana_refresh() -> dict:
        """Read everything from Asana again (Settings → Asana → Refresh)."""
        _asana_ready()
        await engine.sync_asana(full=True)
        st = engine.asana.status()
        if not st.get("ok"):
            from .work import ValidationError
            raise ValidationError(st.get("error") or "Couldn't read Asana")
        return fresh(message=f"Read {st.get('cached', 0)} open Asana tasks")

    @r.post("/asana/preview")
    def asana_preview(payload: dict | None = Body(None)) -> dict:
        """What a slice would bring in: send draft settings, nothing is saved."""
        _asana_ready()
        return engine.asana.preview(payload or {})

    @r.post("/asana/notes")
    async def asana_notes(payload: dict = Body(...)) -> dict:
        """Change a notes field (Notes / Next Steps) or the description, in Asana."""
        _asana_ready()
        await engine.asana_notes(int(payload["item"]), str(payload.get("name") or ""), str(payload.get("text") or ""))
        return fresh()

    @r.post("/asana/title")
    async def asana_title(payload: dict = Body(...)) -> dict:
        """Rename the task in Asana."""
        _asana_ready()
        await engine.asana_title(int(payload["item"]), str(payload.get("title") or ""))
        return fresh()

    @r.post("/asana/subtask")
    async def asana_subtask(payload: dict = Body(...)) -> dict:
        _asana_ready()
        from .asana import AsanaError
        from .work import ValidationError
        try:
            await engine.asana.set_subtask(str(payload["gid"]), bool(payload.get("completed", True)))
        except AsanaError as err:
            raise ValidationError(str(err)) from err
        await engine.changed("asana")
        return fresh()

    @r.post("/sync")
    async def sync() -> dict:
        await engine.sync_todos()
        await engine.sync_email()
        await engine.sync_asana()
        await engine.refresh_presence()
        return fresh()

    # ----- Landfall valley, the game view -----

    @r.get("/game")
    async def game_view() -> dict:
        """The valley's live data: today's tasks as buildings, stream progress, supplies earned and readings."""
        return await game.game_view(engine)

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
        return await game.game_view(engine)

    @r.post("/game/restart")
    async def game_restart() -> dict:
        game.restart(engine.db, engine.clock())
        await engine.changed("game")
        return await game.game_view(engine)

    @r.get("/game/doc/{path:path}")
    def game_doc(path: str) -> dict:
        return game.get_doc(engine.db, path)

    @r.put("/game/doc/{path:path}")
    def game_doc_set(path: str, payload: dict = Body(...)) -> dict:
        return game.set_doc(engine.db, path, payload)

    @r.get("/ha/options")
    async def ha_options() -> dict:
        """Choices for Settings: to-do lists, notify services, people and calendars in Home Assistant."""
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
        return {"todo": pick("todo."), "notify": notify, "person": pick("person.") + pick("device_tracker."),
                "calendar": pick("calendar."), "zones": [z["name"] for z in zones]}

    return r


def dumps(data) -> str:
    return json.dumps(data, separators=(",", ":"))
