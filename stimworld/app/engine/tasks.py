"""Task actions (engine)
For: the actions the screens and Home Assistant take on tasks, each followed by the syncs they need.
Remember: most actions end in after_item, which syncs and tells the screens."""

from __future__ import annotations



class TasksPart:
    async def after_item(self, item: dict, what: str = "item") -> dict:
        if item.get("source") == "ha_todo" and item.get("todo_entity"):
            self.sync_soon(item["todo_entity"])
        if item.get("source") == "gmail":
            self.email_soon()
        if item.get("source") == "asana":
            self.asana_soon()
        await self.changed(what)
        return item

    async def item_create(self, data: dict) -> dict:
        return await self.after_item(self.work.create_item(data))

    async def quick_add(self, text: str, context: str | None, extra: dict | None = None) -> dict:
        ctx = context if context in ("home", "work") else None
        if ctx is None and self.context_info()["context"] in ("home", "work"):
            ctx = self.context_info()["context"]
        item = self.work.quick_add(text, ctx, extra)
        up = next((c for c in item["connections"] if c["kind"] == "parent"), None)
        if up and await self._asana_mirror("subtask", item["id"], up["other"], True):  # "> an Asana task"
            self.work.links.add("subtask", item["id"], up["other"], origin="asana")
            item = self.work.item(item["id"])
        return await self.after_item(item)

    async def add_from_ha(self, payload: dict) -> tuple[dict, bool]:
        """A task from a Home Assistant automation. With a key, there's at most one open task for it:
        a second finish brings the open one back to today and starts its reminder again."""
        key = str(payload.get("key") or "").strip() or None
        ctx = payload.get("context")
        extra = {k: payload[k] for k in ("streams", "planned_day", "importance", "description", "focus") if payload.get(k)}
        if payload.get("stream"):
            extra["streams"] = [payload["stream"]]
        if payload.get("remind_in") not in (None, ""):
            extra["remind_at"] = self.remind_time(payload["remind_in"])
        if key:
            existing = self.work.find_open_by_key(key)
            if existing:
                changes = {"planned_day": extra.get("planned_day") or self.work.today().isoformat()}
                if extra.get("remind_at"):
                    changes["remind_at"] = extra["remind_at"]
                return await self.item_update(existing[0], changes), False
            extra["ha_key"] = key
        title = str(payload.get("title") or "").strip()
        item = await (self.quick_add(title, ctx, extra) if payload.get("parse", True) else self.item_create({"title": title, "context": ctx, **extra}))
        self.work.mark_new(item["id"])  # from outside: new, unless it came planned
        await self.changed("item")
        return self.work.item(item["id"]), True

    async def complete_by_key(self, key: str) -> int:
        """Tick off the open tasks an automation added with this key; how many."""
        ids = self.work.find_open_by_key(str(key or "").strip())
        for item_id in ids:
            await self.item_action(item_id, "complete")
        return len(ids)

    async def item_update(self, item_id: int, data: dict) -> dict:
        return await self.after_item(self.work.update_item(item_id, data))

    async def item_markers(self, item_id: int, data: dict) -> dict:
        was = bool(self.work.item(item_id).get("focus"))
        item = self.work.set_markers(item_id, data)
        if data.get("focus") and not was and self.place_in_focus(item_id):  # only on joining Focus: a stopped task doesn't jump  # a Focus task finds its own time today
            item = self.work.item(item_id)
        return await self.after_item(item)

    async def item_action(self, item_id: int, action: str) -> dict:
        fn = {"complete": self.work.complete, "reopen": self.work.reopen, "archive": self.work.archive,
              "delete": self.work.delete}[action]
        reminded = action in ("complete", "archive", "delete") and self.db.one(
            "SELECT reminded_at FROM items WHERE id = ?", (item_id,))
        item = fn(item_id)
        if reminded and reminded["reminded_at"]:
            await self.clear_notification(f"stimworld_item_{item_id}")
        if action in ("complete", "archive", "delete"):
            state = self.timer.state
            if state and state.get("item_id") == item_id and state.get("mode") == "timer":
                self.timer.stop()
        return await self.after_item(item)

    async def item_move(self, item_id: int, before: int | None, after: int | None) -> dict:
        return await self.after_item(self.work.move(item_id, before, after), "order")

    async def undo(self) -> dict:
        result = self.work.undo()
        await self.after_item(result["item"])
        return result
