"""Sensors: the context, the timer, and today's tasks for Home and Work."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import StimworldConfigEntry
from .entity import StimworldEntity

TIMER_STATES = ["idle", "focus", "short_break", "long_break", "running", "paused", "waiting"]


async def async_setup_entry(hass: HomeAssistant, entry: StimworldConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    c = entry.runtime_data
    async_add_entities([ContextSensor(c), TimerSensor(c), TimerEndsSensor(c), TodaySensor(c, "home"),
                        TodaySensor(c, "work"), TimeTodaySensor(c)])


class ContextSensor(StimworldEntity, SensorEntity):
    """home, work or both: what Stimworld is showing now."""
    key = "context"
    _attr_icon = "mdi:orbit"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = ["home", "work", "both"]

    @property
    def native_value(self) -> str | None:
        return (self.data.get("context") or {}).get("context")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        ctx = self.data.get("context") or {}
        return {"mode": "manual" if ctx.get("manual") else "auto", "reason": ctx.get("reason"),
                "auto_context": ctx.get("auto"), "working_hours": ctx.get("working_hours"),
                "holiday": ctx.get("holiday"), "where": ctx.get("where")}


def timer_state(timer: dict) -> str:
    status = timer.get("status") or "idle"
    if status in ("paused", "waiting", "idle"):
        return status
    return timer.get("phase") or "running"


class TimerSensor(StimworldEntity, SensorEntity):
    """idle, focus, short_break, long_break, running (plain timer), paused or waiting."""
    key = "timer"
    _attr_icon = "mdi:timer-outline"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = TIMER_STATES

    @property
    def native_value(self) -> str:
        return timer_state(self.data.get("timer") or {})

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        t = self.data.get("timer") or {}
        return {"task": t.get("item_title"), "task_id": t.get("item_id"), "mode": t.get("mode"),
                "round": t.get("round"), "rounds": t.get("rounds"), "next": t.get("next"),
                "ends_at": t.get("ends_at"), "remaining": t.get("remaining")}


class TimerEndsSensor(StimworldEntity, SensorEntity):
    """When the current focus round or break ends: for countdown cards and automations."""
    key = "timer_ends"
    _attr_icon = "mdi:timer-sand"
    _attr_device_class = SensorDeviceClass.TIMESTAMP

    @property
    def native_value(self) -> datetime | None:
        t = self.data.get("timer") or {}
        if t.get("status") == "running" and t.get("ends_at"):
            return datetime.fromisoformat(t["ends_at"])
        return None


class TodaySensor(StimworldEntity, SensorEntity):
    """How many Home (or Work) tasks are left for today."""
    _attr_icon = "mdi:calendar-check-outline"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = "tasks"

    def __init__(self, coordinator, context: str) -> None:
        self.key = f"today_{context}"
        self.context = context
        super().__init__(coordinator)

    @property
    def native_value(self) -> int:
        return ((self.data.get("lists") or {}).get(self.context) or {}).get("today", 0)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        lst = (self.data.get("lists") or {}).get(self.context) or {}
        return {"open": lst.get("open", 0), "done_today": lst.get("done_today", 0),
                "today": [i["title"] for i in lst.get("items", []) if i.get("today")][:20]}


class TimeTodaySensor(StimworldEntity, SensorEntity):
    """Time logged on tasks today, from plain timers and focus rounds."""
    key = "time_today"
    _attr_icon = "mdi:clock-check-outline"
    _attr_device_class = SensorDeviceClass.DURATION
    _attr_native_unit_of_measurement = UnitOfTime.MINUTES
    _attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def native_value(self) -> int:
        return round((self.data.get("seconds_today") or 0) / 60)
