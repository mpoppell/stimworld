"""Asana's REST API, with a personal access token.

Only what Stimworld needs: who you are and your workspaces, the tasks assigned to you (with
their projects, parent, custom fields and tags), and completing or restoring a task.
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
from typing import Any, Awaitable, Callable

import httpx

log = logging.getLogger(__name__)

BASE = "https://app.asana.com/api/1.0"
TASK_FIELDS = ",".join([
    "name", "permalink_url", "completed", "completed_at", "due_on", "due_at", "modified_at", "created_at",
    "parent.gid", "parent.name", "num_subtasks",
    "memberships.project.gid", "memberships.project.name",
    "custom_fields.gid", "custom_fields.name", "custom_fields.resource_subtype", "custom_fields.display_value",
    "custom_fields.number_value", "custom_fields.enum_value.name", "custom_fields.enum_value.gid",
    "custom_fields.multi_enum_values.name", "custom_fields.enum_options.name", "custom_fields.enum_options.enabled",
    "tags.name",
    "dependencies.name", "dependencies.completed", "dependents.name", "dependents.completed",
])
WITHOUT_DEPENDENCIES = ",".join(f for f in TASK_FIELDS.split(",") if not f.startswith("dependen"))
MAX_PAGES = 120  # 12,000 tasks: plenty, and a stop if something loops
SHORT_WAIT = 30    # seconds: a "slow down" this short is waited out in place, so a long read isn't lost
SHORT_TRIES = 2    # ... at most this many times in a row, then it waits between reads
DEFAULT_WAIT = 60  # seconds, when Asana says slow down without saying for how long


class AsanaError(Exception):
    """Asana couldn't be reached or refused. The message is for the user."""


class AsanaBusy(AsanaError):
    """Asana said slow down, and its wait hasn't passed yet."""


def retry_after(resp: httpx.Response) -> float:
    """How many seconds Asana asked us to wait (Retry-After), or a minute if it didn't say."""
    try:
        wait = float(resp.headers.get("Retry-After", ""))
    except ValueError:
        return DEFAULT_WAIT
    return wait if math.isfinite(wait) and wait >= 0 else DEFAULT_WAIT


def _busy(seconds: float) -> AsanaBusy:
    s = max(1, math.ceil(seconds))
    when = (f"{s} seconds" if s != 60 else "a minute") if s < 90 else f"{math.ceil(s / 60)} minutes"
    return AsanaBusy(f"Asana asked Stimworld to slow down, so it'll wait {when} before reading Asana again.")


class AsanaClient:
    def __init__(self, token: str, transport: httpx.AsyncBaseTransport | None = None,
                 clock: Callable[[], float] = time.monotonic,
                 sleep: Callable[[float], Awaitable[None]] = asyncio.sleep) -> None:
        self._client = httpx.AsyncClient(base_url=BASE, timeout=30, transport=transport,
                                         headers={"Authorization": f"Bearer {token.strip()}", "Accept": "application/json"})
        self._clock, self._sleep = clock, sleep
        self._wait_until = 0.0  # no calls before this (clock time), because Asana asked us to wait
        self.cut_short: int | None = None  # the last read of your tasks stopped at MAX_PAGES, with this many

    async def close(self) -> None:
        await self._client.aclose()

    async def _call(self, method: str, path: str, params: dict | None = None, json: dict | None = None) -> Any:
        """One request. When Asana says slow down, a short wait is waited out here; a longer one is kept,
        and every call until it has passed is refused without asking Asana (asking early counts against us)."""
        for attempt in range(SHORT_TRIES + 1):
            left = self._wait_until - self._clock()
            if left > 0:
                raise _busy(left)
            try:
                resp = await self._client.request(method, path, params=params, json=json)
            except httpx.HTTPError as err:
                raise AsanaError(f"Couldn't reach Asana: {err}") from err
            if resp.status_code != 429:
                break
            wait = retry_after(resp)
            if wait <= SHORT_WAIT and attempt < SHORT_TRIES:
                log.info("Asana asked to slow down: waiting %s seconds", wait)
                await self._sleep(wait)
                continue
            self._wait_until = self._clock() + wait
            raise _busy(wait)
        if resp.status_code == 401:
            raise AsanaError("Asana refused the token. Make a new one at app.asana.com/0/my-apps and paste it into the app's Configuration.")
        if resp.status_code == 403:
            raise AsanaError("Asana says the token isn't allowed to do that (your organisation may restrict API access).")
        if resp.status_code >= 400:
            raise AsanaError(f"Asana said {resp.status_code}: {resp.text[:200]}")
        return resp.json()

    async def me(self) -> dict:
        body = await self._call("GET", "/users/me", {"opt_fields": "gid,name,email,workspaces.gid,workspaces.name"})
        return body["data"]

    async def my_tasks(self, workspace: str, completed_since: str, modified_since: str | None = None,
                       description: bool = False) -> list[dict]:
        """Tasks assigned to you: incomplete, or completed since `completed_since` ("now" for open only).
        description: also each task's own notes. Dependencies come too, unless Asana won't give them."""
        fields = TASK_FIELDS + (",notes" if description else "")
        try:
            return await self._my_tasks(workspace, completed_since, modified_since, fields)
        except AsanaError as err:
            if not str(err).startswith("Asana said 400"):
                raise
            log.info("Asana wouldn't give dependencies (%s); reading without them", err)
            return await self._my_tasks(workspace, completed_since, modified_since,
                                        WITHOUT_DEPENDENCIES + (",notes" if description else ""))

    async def _my_tasks(self, workspace: str, completed_since: str, modified_since: str | None, fields: str) -> list[dict]:
        params = {"assignee": "me", "workspace": workspace, "completed_since": completed_since,
                  "opt_fields": fields, "limit": 100}
        if modified_since:
            params["modified_since"] = modified_since
        out: list[dict] = []
        for _ in range(MAX_PAGES):
            body = await self._call("GET", "/tasks", params)
            out.extend(body.get("data") or [])
            nxt = (body.get("next_page") or {}).get("offset")
            if not nxt:
                self.cut_short = None
                return out
            params["offset"] = nxt
        log.warning("Stopped reading Asana after %s pages (%s tasks)", MAX_PAGES, len(out))
        self.cut_short = len(out)
        return out

    async def task(self, gid: str, extra_fields: str = "") -> dict:
        body = await self._call("GET", f"/tasks/{gid}", params={"opt_fields": TASK_FIELDS + extra_fields})
        return body["data"]

    async def update(self, gid: str, data: dict) -> dict:
        """Change a task: {"notes": ...} or {"custom_fields": {field_gid: text}}."""
        body = await self._call("PUT", f"/tasks/{gid}", json={"data": data}, params={"opt_fields": TASK_FIELDS})
        return body["data"]

    async def add_dependency(self, gid: str, on: str) -> None:
        """gid can't start until `on` is done."""
        await self._call("POST", f"/tasks/{gid}/addDependencies", json={"data": {"dependencies": [on]}})

    async def remove_dependency(self, gid: str, on: str) -> None:
        await self._call("POST", f"/tasks/{gid}/removeDependencies", json={"data": {"dependencies": [on]}})

    async def set_parent(self, gid: str, parent: str | None) -> dict:
        """Make gid a subtask of parent (None: a task of its own again)."""
        body = await self._call("POST", f"/tasks/{gid}/setParent", json={"data": {"parent": parent}},
                                params={"opt_fields": TASK_FIELDS})
        return body["data"]

    async def add_subtask(self, parent: str, name: str, notes: str = "", due_on: str | None = None) -> dict:
        """A new subtask, assigned to you."""
        data = {"name": name, "assignee": "me"}
        if notes:
            data["notes"] = notes
        if due_on:
            data["due_on"] = due_on
        body = await self._call("POST", f"/tasks/{parent}/subtasks", json={"data": data}, params={"opt_fields": TASK_FIELDS})
        return body["data"]

    async def set_completed(self, gid: str, completed: bool) -> dict:
        body = await self._call("PUT", f"/tasks/{gid}", json={"data": {"completed": completed}},
                                params={"opt_fields": TASK_FIELDS})
        return body["data"]
