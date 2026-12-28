"""Task routes (api)
For: the API for tasks: making, changing, planning, connecting and quick add.
Remember: every change returns fresh(), so the screen that made it redraws straight away."""

from __future__ import annotations

from fastapi import Body
from fastapi import Request
from fastapi import APIRouter
from ..access.current import viewer
from ..access.adding import own_new_task
from ..access.doors import filter_outline
from ..engine import Engine


def add(r: APIRouter, engine: Engine, fresh) -> None:
    # ----- items -----

    @r.post("/items")
    async def create(payload: dict = Body(...)) -> dict:
        item = await engine.item_create(payload)
        own_new_task(engine, viewer(), item["id"])
        return fresh(item=item)

    @r.post("/quick-add")
    async def quick_add(payload: dict = Body(...)) -> dict:
        extra = {k: payload.get(k) for k in ("streams", "planned_day", "focus") if payload.get(k)}
        item = await engine.quick_add(str(payload.get("text") or ""), payload.get("context"), extra)
        own_new_task(engine, viewer(), item["id"])
        return fresh(item=item)

    @r.post("/quick-add/preview")
    def preview(payload: dict = Body(...)) -> dict:
        parsed = engine.work.parse_quick(str(payload.get("text") or ""), payload.get("context"))
        v, up = viewer(), parsed.get("parent")
        if up and up["id"] and v is not None and not v.everything and up["id"] not in v.visible(engine)[0]:
            parsed["parent"] = {"title": " ".join(str(payload.get("text") or "").rsplit(" > ", 1)[-1].split()), "id": None, "new": True}
        return parsed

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

    @r.post("/connections/{connection_id}/met")
    async def connection_met(connection_id: int, payload: dict = Body(...)) -> dict:
        """A task waiting on a meeting that has ended: {ready: true} lets it go ahead, false keeps it waiting."""
        await engine.answer_meeting(connection_id, bool(payload.get("ready")))
        return fresh()

    @r.delete("/connections/{connection_id}")
    async def connection_remove(connection_id: int) -> dict:
        await engine.connection_remove(connection_id)
        return fresh()

    @r.get("/connect/search")
    def connect_search(request: Request) -> dict:
        p = request.query_params
        v = viewer()
        found = engine.work.connections.search(p.get("from") or "", p.get("q") or "", medicines=v is None or v.everything)
        if v is None or v.everything:
            return found
        tasks, things, _ = v.visible(engine)  # an Assigned account finds only what it sees, and makes nothing new here
        seen = lambda r: r["id"] in (tasks if r["kind"] == "task" else things if r["kind"] == "thing" else set())  # noqa: E731
        return {"results": [r for r in found["results"] if seen(r)], "create": []}

    @r.get("/outline/{kind}/{end_id}")
    def outline(kind: str, end_id: int, request: Request) -> dict:
        p = request.query_params
        seen = [x for x in (p.get("seen") or "").split(",") if x]
        return filter_outline(engine, viewer(), engine.work.connections.outline((kind, end_id), p.get("from") or None, seen))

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
                from ..work import ValidationError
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
            from ..work import ValidationError
            raise ValidationError("That event isn't on your calendar any more")
        meeting = m.match(meeting_id, event, every=bool(payload.get("every")))
        await engine.changed("item")
        return fresh(meeting=meeting)

    @r.post("/items/bulk")
    async def items_bulk(payload: dict = Body(...)) -> dict:
        """One change to many tasks: {"ids": [1, 2], "change": {"planned_day": "2027-01-05"}}; one undo puts them all back."""
        done = await engine.items_bulk(payload.get("ids"), payload.get("change"))
        return fresh(**done)

    @r.patch("/items/{item_id}")
    async def update(item_id: int, payload: dict = Body(...)) -> dict:
        item = await engine.item_update(item_id, payload)
        return fresh(item=item)

    # ----- templates: a task and its subtasks, made again (Everything accounts only: not in ASSIGNED) -----

    @r.post("/templates")
    async def template_save(payload: dict = Body(...)) -> dict:
        t = engine.work.save_template(int(payload.get("from") or 0), payload.get("name"))
        await engine.changed("item")
        return fresh(template=t)

    @r.patch("/templates/{template_id}")
    async def template_change(template_id: str, payload: dict = Body(...)) -> dict:
        t = engine.work.update_template(template_id, payload)
        await engine.changed("item")
        return fresh(template=t)

    @r.delete("/templates/{template_id}")
    async def template_remove(template_id: str) -> dict:
        engine.work.remove_template(template_id)
        await engine.changed("item")
        return fresh()

    @r.post("/templates/{template_id}/use")
    async def template_use(template_id: str, payload: dict = Body(default={})) -> dict:
        item = engine.work.use_template(template_id, payload.get("start"))
        await engine.changed("item")
        return fresh(item=item)

    @r.post("/task-fields")
    async def task_field_add(payload: dict = Body(...)) -> dict:
        field = engine.work.add_task_field(payload)
        await engine.changed("item")
        return fresh(field=field)

    @r.patch("/task-fields/{key}")
    async def task_field_update(key: str, payload: dict = Body(...)) -> dict:
        engine.work.update_task_field(key, payload)
        await engine.changed("item")
        return fresh()

    @r.delete("/task-fields/{key}")
    async def task_field_remove(key: str) -> dict:
        engine.work.remove_task_field(key)
        await engine.changed("item")
        return fresh()

    @r.post("/items/{item_id}/markers")
    async def markers(item_id: int, payload: dict = Body(...)) -> dict:
        item = await engine.item_markers(item_id, payload)
        return fresh(item=item)

    @r.post("/items/{item_id}/where")
    async def item_where(item_id: int, payload: dict = Body(...)) -> dict:
        item = engine.register.set_where(item_id, payload.get("thing_id"))
        await engine.changed("item")
        return fresh(item=item)

    @r.post("/items/{item_id}/inbox")
    async def item_inbox(item_id: int, payload: dict = Body(...)) -> dict:
        """Seen (decided: Someday, or opened), Later (back tomorrow) or Back (unplanned, to decide again)."""
        item = (engine.work.inbox_back(item_id) if payload.get("back") else engine.work.inbox_later(item_id) if payload.get("later")
                else engine.work.inbox_seen(item_id))
        await engine.changed("item")
        return fresh(item=item)

    @r.post("/items/{item_id}/{action}")
    async def item_action(item_id: int, action: str) -> dict:
        if action not in ("complete", "reopen", "archive", "delete"):
            from ..work import ValidationError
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
