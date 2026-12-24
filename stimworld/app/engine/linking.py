"""Connections (engine)
For: connecting tasks, things and meetings, and sending Asana notes and titles.
Remember: connect can make the other end first, so it may create a task, thing or meeting."""

from __future__ import annotations



class LinkingPart:
    async def link_add(self, data: dict) -> None:
        """Connect two tasks. A subtask or dependency between Asana tasks is made in Asana too (first,
        so nothing changes here if Asana says no)."""
        kind = str(data.get("kind") or "")
        item, target = data.get("item"), data.get("target")
        if kind in ("subtask", "dependency") and item and target and not data.get("event"):
            self.work.links._row(int(item))  # both still here, before asking Asana
            self.work.links._row(int(target))
            if await self._asana_mirror(kind, int(item), int(target), True):
                self.work.links.add(kind, int(item), int(target), origin="asana")
                await self.changed("item")
                return
        self.work.links.add(kind, item, target, data.get("event"), data.get("lead_days"))
        await self.changed("item")

    async def connect(self, data: dict) -> dict:
        """Connect two ends from the one Connect box, making the second one first if it's new.
        Task-to-task subtasks and dependencies go through link_add, so Asana mirrors them."""
        from ..connections import as_end
        from ..register import TIE_KINDS
        kind = str(data.get("kind") or "connected")
        created = None

        def end_of(given) -> tuple[str, int]:
            """An end, or a new one made now: {new: task | thing | meeting, title}."""
            nonlocal created
            if not (isinstance(given, dict) and given.get("new")):
                return as_end(given)
            title = " ".join(str(given.get("title") or "").split())
            new = given["new"]
            if new == "task":
                made = ("task", self.work.create_item({"title": title})["id"])
            elif new == "thing":
                made = ("thing", self.register.create({"name": title, "status": "wishlist"})["id"])
            elif new == "meeting":
                made = ("meeting", self.work.meetings.create(title, every=bool(given.get("every")))["id"])
            else:
                from ..work import ValidationError
                raise ValidationError("Choose a task, thing or meeting to make")
            created = self.work.connections.ends_info([made]).get(made)
            return made

        with self.db.tx():
            a = end_of(data.get("a"))
            b = end_of(data.get("b") or {})
            c = self.work.connections
            if a[0] == "task" and b[0] == "task" and kind in ("subtask", "dependency", "leads_to", "connected"):
                pass  # below, outside the transaction, so Asana is asked first
            elif kind in ("dependency", "leads_to") and a[0] == "task":
                self.work.links.add(kind, a[1], end=b, lead_days=data.get("lead_days"))
            elif kind == "where" and a[0] == "task" and b[0] == "thing":
                self.register.set_where(a[1], b[1], main=not c.rows("where", a=a))
            elif kind in TIE_KINDS and a[0] == b[0] == "thing":
                self.register.tie({"kind": kind, "from_id": a[1], "to_id": b[1], "note": data.get("note")})
            else:
                c.add(kind, a, b)
        if a[0] == "task" and b[0] == "task" and kind in ("subtask", "dependency", "leads_to", "connected"):
            await self.link_add({"kind": "linked" if kind == "connected" else kind, "item": a[1], "target": b[1]})
        stored = "connected" if kind == "linked" else kind
        first, second = (b, a) if stored == "connected" and b < a else (a, b)
        row = self.work.connections.find(stored, first, second)
        await self.changed("item")
        return {"connection": row, "created": created}

    async def connection_change(self, connection_id: int, data: dict) -> dict:
        c = self.work.connections
        row = c.get(connection_id)
        if not row:
            from ..db import NotFound
            raise NotFound("That connection isn't there any more")
        out: dict = {}
        if "ticked" in data:
            if row["kind"] == "get" and row["b_kind"] == "task":
                # a task on the list is completed (or reopened) the usual way: synced, its reminder and timer cleared
                status = (self.work.item(row["b_id"]) or {}).get("status")
                if data["ticked"] and status == "open":
                    await self.item_action(row["b_id"], "complete")
                elif not data["ticked"] and status == "done":
                    await self.item_action(row["b_id"], "reopen")
            out = c.tick(row["id"], bool(data["ticked"]))
        if data.get("main") and row["kind"] == "where":
            self.register.set_main_where(row["a_id"], row["b_id"])
        if data.get("kind") and data["kind"] != row["kind"]:
            await self.connection_remove(row["id"])
            out = await self.connect({"kind": data["kind"], "a": (row["a_kind"], row["a_id"]),
                                      "b": (row["b_kind"], row["b_id"])})
        await self.changed("item")
        return out

    async def connection_remove(self, connection_id: int) -> None:
        from ..register import TIE_KINDS
        row = self.work.connections.get(connection_id)
        if not row:
            return
        if row["kind"] in TIE_KINDS:
            self.register.untie(row["id"])
        elif row["kind"] == "where":
            with self.db.tx():
                self.work.connections.remove(row["id"])
                self.register._sync_main(row["a_id"])
        else:
            await self.link_remove(row["id"])
        await self.changed("item")

    async def link_remove(self, link_id: int) -> None:
        row = self.work.links.row(int(link_id))
        if row and row["origin"] == "asana":
            await self._asana_mirror(row["kind"], row["item_id"], row["target_id"], False)
        self.work.links.remove(link_id)
        await self.changed("item")

    async def asana_notes(self, item_id: int, name: str, text: str) -> None:
        from ..asana import AsanaError
        from ..work import ValidationError
        try:
            await self.asana.set_notes(item_id, name, text)
        except AsanaError as err:
            raise ValidationError(str(err)) from err
        await self.changed("item")

    async def asana_title(self, item_id: int, title: str) -> None:
        from ..asana import AsanaError
        from ..work import ValidationError
        try:
            await self.asana.set_title(item_id, title)
        except AsanaError as err:
            raise ValidationError(str(err)) from err
        await self.changed("item")
