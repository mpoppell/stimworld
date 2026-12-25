"""Copy from Wellbeing (health)
For: copying your Wellbeing data into health.db, and copying it again every few minutes to keep it fresh, until Stimworld takes over; and telling Wellbeing about taking over and handing back.
Remember: the copy is made beside the old one and swapped in only once it's complete, so a failed copy changes nothing; the last copy is kept as health.db.before-copy."""

from __future__ import annotations

import json
import logging
import os
import re
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Awaitable, Callable

import httpx

from ..work import ValidationError

log = logging.getLogger("stimworld.health")

STATUS_FILE = "health-copy.json"
NAME = re.compile(r"[a-z_][a-z0-9_]*")
Fetch = Callable[[str, str, str], Awaitable[dict]]
Post = Callable[[str, str, str, dict], Awaitable[dict]]


async def fetch_from_wellbeing(url: str, token: str, user_id: str) -> dict:
    async with httpx.AsyncClient(timeout=120) as client:
        r = await client.get(f"{url}/api/integration/export", params={"user_id": user_id},
                             headers={"Authorization": f"Bearer {token}"})
        if r.status_code == 404:
            raise ValidationError("Wellbeing has no log for your account")
        r.raise_for_status()
        return r.json()


async def post_to_wellbeing(url: str, token: str, path: str, body: dict) -> dict:
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            r = await client.post(f"{url}{path}", json=body, headers={"Authorization": f"Bearer {token}"})
    except httpx.HTTPError as err:
        raise ValidationError(f"Wellbeing didn't answer ({err.__class__.__name__}). Is it running?") from None
    if r.status_code == 404:
        raise ValidationError("Wellbeing needs updating to 0.38.0 or later first")
    if r.status_code >= 400:
        try:
            detail = r.json().get("detail")
        except ValueError:
            detail = None
        raise ValidationError(f"Wellbeing said: {detail or r.status_code}")
    return r.json()


class HealthCopy:
    def __init__(self, data_dir: Path, ha_config_dir: Path | None, clock, fetch: Fetch | None = fetch_from_wellbeing,
                 post: Post = post_to_wellbeing) -> None:
        self.data_dir, self.ha_config_dir, self.clock, self.fetch, self.post = Path(data_dir), ha_config_dir, clock, fetch, post

    @property
    def path(self) -> Path:
        return self.data_dir / "health.db"

    def _connection(self) -> dict:
        """Wellbeing's address and key, which it leaves in Home Assistant's config folder for its own integration."""
        try:
            data = json.loads((Path(self.ha_config_dir or "/nowhere") / "custom_components" / "wellbeing_tracker" / "addon.json").read_text())
            return {"url": str(data["url"]).rstrip("/"), "token": str(data["token"])}
        except (OSError, ValueError, KeyError, TypeError):
            raise ValidationError("Wellbeing isn't installed, or hasn't started since it was updated") from None

    async def copy(self, user_id: str) -> dict:
        conn_info = self._connection()
        data = await self.fetch(conn_info["url"], conn_info["token"], user_id)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        fresh = self.data_dir / "health.db.copying"
        fresh.unlink(missing_ok=True)
        counts = _write(fresh, data)
        if self.path.exists():
            os.replace(self.path, self.data_dir / "health.db.before-copy")
        os.replace(fresh, self.path)
        status = {"at": self.clock().isoformat(timespec="seconds"), "counts": counts, "user_version": data.get("user_version")}
        (self.data_dir / STATUS_FILE).write_text(json.dumps(status))
        return status

    async def handover(self, user_id: str) -> dict:
        """Tell Wellbeing that Stimworld takes over. Raises ValidationError unless Wellbeing confirms."""
        c = self._connection()
        out = await self.post(c["url"], c["token"], "/api/integration/handover", {"user_id": user_id})
        if not out.get("handed_over"):
            raise ValidationError("Wellbeing didn't confirm the handover")
        return out

    async def takeback(self, user_id: str, data: dict) -> dict:
        c = self._connection()
        return await self.post(c["url"], c["token"], "/api/integration/takeback", {"user_id": user_id, "data": data})

    async def refresh(self) -> bool:
        """Copy again for whoever's data is in the copy. Does nothing before the first copy, or once Stimworld owns
        the log; a failure keeps the last one."""
        from .owner import Owner
        if Owner(self.data_dir, self.clock).stimworld:
            return False
        try:
            conn = sqlite3.connect(f"file:{self.path}?mode=ro", uri=True)
            try:
                row = conn.execute("SELECT id FROM users ORDER BY id LIMIT 1").fetchone()
            finally:
                conn.close()
        except sqlite3.Error:
            return False
        if not row:
            return False
        try:
            await self.copy(row[0])
        except Exception as err:  # Wellbeing restarting or off: try again next time
            log.info("Couldn't refresh the Health copy: %s", err)
            return False
        return True

    def status(self) -> dict | None:
        try:
            return json.loads((self.data_dir / STATUS_FILE).read_text())
        except (OSError, ValueError):
            return None


def _write(path: Path, data: dict) -> dict:
    conn = sqlite3.connect(path)
    try:
        with conn:
            for statement in data.get("schema") or []:
                conn.execute(statement)
            counts = {}
            for table, rows in sorted((data.get("tables") or {}).items()):
                if not NAME.fullmatch(table):
                    raise ValidationError(f"Wellbeing sent a table called {table!r}")
                for row in rows:
                    cols = list(row)
                    if not all(NAME.fullmatch(c) for c in cols):
                        raise ValidationError(f"Wellbeing sent an odd column in {table}")
                    conn.execute(f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})",
                                 [row[c] for c in cols])
                counts[table] = len(rows)
            conn.execute(f"PRAGMA user_version = {int(data.get('user_version') or 0)}")
        return counts
    except Exception:
        conn.close()
        path.unlink(missing_ok=True)
        raise
    finally:
        conn.close()
