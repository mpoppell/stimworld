from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

TZ = ZoneInfo("Australia/Melbourne")
POPS = {"X-Remote-User-Id": "u-pops", "X-Remote-User-Name": "pops", "X-Remote-User-Display-Name": "Pops"}


class Clock:
    """A clock the tests move by hand. Starts Monday 7 Dec 2026, 10:00."""

    def __init__(self, start: datetime | None = None) -> None:
        self.now = start or datetime(2026, 12, 7, 10, 0, tzinfo=TZ)

    def __call__(self) -> datetime:
        return self.now

    def set(self, *args) -> None:
        self.now = datetime(*args, tzinfo=TZ)

    def advance(self, **kw) -> None:
        self.now = self.now + timedelta(**kw)


class FakeHA:
    """Just enough of Home Assistant: states, to-do lists, calendars and service calls."""

    def __init__(self) -> None:
        self.states: dict[str, dict] = {
            "person.pops": {"entity_id": "person.pops", "state": "home", "attributes": {"friendly_name": "Pops"}},
            "zone.work": {"entity_id": "zone.work", "state": "0", "attributes": {"friendly_name": "Work"}},
            "todo.shopping_list": {"entity_id": "todo.shopping_list", "state": "0",
                                   "attributes": {"friendly_name": "Shopping list", "supported_features": 15}},
            "todo.haos_list": {"entity_id": "todo.haos_list", "state": "0",
                               "attributes": {"friendly_name": "HAOS List", "supported_features": 127}},
        }
        self.todos: dict[str, list[dict]] = {"todo.shopping_list": [], "todo.haos_list": []}
        self.calendars: dict[str, list[dict]] = {"calendar.holidays_in_australia": []}
        self.calls: list[tuple[str, str, dict]] = []
        self.answers: dict = {}
        self.events: list[tuple[str, dict]] = []
        self.fail_services: set[str] = set()
        self.registry: list[dict] = []  # entity registry entries, for things only the websocket has
        self.ws_calls = 0
        self.next_uid = 100
        self.configured = True
        self.connected = True

    def add_todo(self, entity: str, summary: str, status: str = "needs_action", **kw) -> str:
        self.next_uid += 1
        uid = f"uid{self.next_uid}"
        self.todos[entity].append({"uid": uid, "summary": summary, "status": status, **kw})
        return uid

    def todo(self, entity: str, uid: str) -> dict | None:
        return next((t for t in self.todos[entity] if t["uid"] == uid), None)

    async def get_config(self):
        return {"time_zone": "Australia/Melbourne"}

    async def get_state(self, entity_id):
        return self.states.get(entity_id)

    async def get_states(self):
        return list(self.states.values())

    async def ws_call(self, message):
        self.ws_calls += 1
        if message.get("type") == "config/entity_registry/list":
            return list(self.registry)
        if message.get("type") == "config/entity_registry/get":
            return next((e for e in self.registry if e["entity_id"] == message.get("entity_id")), None)
        return None

    def add_browser(self, name: str, device: str | None = None) -> str:
        """A browser that turned on push in Home Assistant's HTML5 integration: a notify and an event entity on one device."""
        device = device or f"dev-{name}"
        self.registry += [{"entity_id": f"notify.{name}", "platform": "html5", "device_id": device, "original_name": name.replace("_", " ").title()},
                          {"entity_id": f"event.{name}", "platform": "html5", "device_id": device}]
        return f"notify.{name}"

    async def get_services(self):
        return [{"domain": "notify", "services": {"mobile_app_matthew_s_s26_ultra": {}, "send_message": {}}}]

    async def calendar_events(self, entity_id, start, end):
        return list(self.calendars.get(entity_id, []))

    async def run_action(self, domain, service, data):
        """An action with an answer; raises with Home Assistant's reason when it fails."""
        self.calls.append((domain, service, data))
        answer = self.answers.get(f"{domain}.{service}")
        if isinstance(answer, Exception):
            from app.ha import ActionFailed
            raise ActionFailed(str(answer))
        return answer or {}

    async def call_service_response(self, domain, service, data):
        self.calls.append((domain, service, data))
        if domain == "todo" and service == "get_items":
            entity = data["entity_id"]
            if entity not in self.todos:
                return None
            return {entity: {"items": [dict(t) for t in self.todos[entity]]}}
        return None

    async def call_service(self, domain, service, data):
        self.calls.append((domain, service, data))
        if f"{domain}.{service}" in self.fail_services:
            return False
        if domain == "todo":
            entity = data["entity_id"]
            if service == "add_item":
                self.add_todo(entity, data["item"], description=data.get("description"))
            elif service == "update_item":
                t = next(t for t in self.todos[entity] if data["item"] in (t["uid"], t["summary"]))
                if "rename" in data:
                    t["summary"] = data["rename"]
                if "status" in data:
                    t["status"] = data["status"]
                if "description" in data:
                    t["description"] = data["description"]
            elif service == "remove_item":
                self.todos[entity] = [t for t in self.todos[entity] if t["uid"] not in data["item"]]
        return True

    async def fire_event(self, event_type, data):
        self.events.append((event_type, data))
        return True

    async def check(self):
        return {"connected": True, "detail": "fake"}

    async def listen(self, handler, event_types):
        return None

    async def close(self):
        return None

    def notifications(self) -> list[dict]:
        return [d for (dom, _s, d) in self.calls if dom == "notify"]


def make_settings(tmp_path: Path, dev: bool = False) -> Settings:
    return Settings(data_dir=tmp_path, dev_mode=dev, log_level="INFO", supervisor_token=None,
                    ha_api_url="http://localhost:1/api", port=8099, panel_path="/stimworld")


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def ha():
    return FakeHA()


@pytest.fixture
def app(tmp_path, clock, ha):
    return create_app(make_settings(tmp_path), clock=clock, ha=ha)


@pytest.fixture
def engine(app):
    return app.state.engine


@pytest.fixture
def client(app):
    """Requests that appear to come through Home Assistant ingress, from your account. Real ingress always
    says which Home Assistant account is asking; the first to open Stimworld gets Everything."""
    return TestClient(app, client=("172.30.32.2", 50000), headers=POPS)


def run(coro):
    return asyncio.run(coro)
