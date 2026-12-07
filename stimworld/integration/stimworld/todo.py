"""Home tasks and Work tasks as Home Assistant to-do lists.

They show on the to-do dashboard and work with Assist: "Add call the plumber to Home tasks",
"What's on my Work tasks?". Each list holds the open tasks for that context, plus what was
done today. A task in streams on both sides is on both lists.
"""

from __future__ import annotations

from datetime import date

from homeassistant.components.todo import TodoItem, TodoItemStatus, TodoListEntity, TodoListEntityFeature
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import StimworldConfigEntry
from .api import StimworldError
from .entity import StimworldEntity


async def async_setup_entry(hass: HomeAssistant, entry: StimworldConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    async_add_entities([TasksList(entry.runtime_data, "home"), TasksList(entry.runtime_data, "work")])


def _due(text: str | None) -> date | None:
    try:
        return date.fromisoformat(text[:10]) if text else None
    except ValueError:
        return None


class TasksList(StimworldEntity, TodoListEntity):
    _attr_icon = "mdi:checkbox-marked-circle-outline"
    _attr_supported_features = (TodoListEntityFeature.CREATE_TODO_ITEM | TodoListEntityFeature.UPDATE_TODO_ITEM
                                | TodoListEntityFeature.DELETE_TODO_ITEM | TodoListEntityFeature.SET_DUE_DATE_ON_ITEM
                                | TodoListEntityFeature.SET_DESCRIPTION_ON_ITEM)

    def __init__(self, coordinator, context: str) -> None:
        self.key = f"{context}_tasks"
        self.context = context
        super().__init__(coordinator)

    def _items(self) -> list[dict]:
        return ((self.data.get("lists") or {}).get(self.context) or {}).get("items", [])

    @property
    def todo_items(self) -> list[TodoItem]:
        return [TodoItem(summary=i["title"], uid=str(i["id"]),
                         status=TodoItemStatus.COMPLETED if i["status"] == "done" else TodoItemStatus.NEEDS_ACTION,
                         due=_due(i.get("due")), description=i.get("description") or None)
                for i in self._items()]

    async def _call(self, coro) -> None:
        try:
            self.coordinator.take(await coro)
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err

    async def async_create_todo_item(self, item: TodoItem) -> None:
        if not item.summary:
            raise ServiceValidationError("Give the task a title")
        due = item.due.isoformat()[:10] if item.due else None
        await self._call(self.coordinator.api.add(item.summary, context=self.context, planned_day=due,
                                                  description=item.description, parse=False))

    async def async_update_todo_item(self, item: TodoItem) -> None:
        current = next((i for i in self._items() if str(i["id"]) == item.uid), None)
        if current is None:
            raise ServiceValidationError("That task isn't on this list any more")
        api = self.coordinator.api
        done = item.status == TodoItemStatus.COMPLETED
        if done != (current["status"] == "done"):
            await self._call(api.item(current["id"], "complete" if done else "reopen"))
        changes: dict = {}
        if item.summary and item.summary != current["title"]:
            changes["title"] = item.summary
        if (item.description or "") != (current.get("description") or ""):
            changes["description"] = item.description or ""
        new_due = item.due.isoformat()[:10] if item.due else None
        if new_due != (current.get("due") or None) and (new_due or current.get("due")):
            changes["due"] = new_due
        if changes:
            await self._call(api.item(current["id"], "update", **changes))

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        for uid in uids:
            await self._call(self.coordinator.api.item(int(uid), "delete"))
