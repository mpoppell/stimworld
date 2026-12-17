"""Files on tasks, places and things: the file goes to Airtable's Files table, a thumbnail stays here."""

from __future__ import annotations

import base64
import binascii
import json
from pathlib import Path

from .airtable import TYPES, Airtable, AirtableError
from .db import NotFound
from .work import ValidationError, Work

THUMB_MAX = 200 * 1024


class Files:
    def __init__(self, work: Work, folder: Path) -> None:
        self.work = work
        self.db = work.db
        self.folder = folder
        self.airtable: Airtable | None = None

    @property
    def ready(self) -> bool:
        return self.airtable is not None

    def thumb_path(self, file_id: int) -> Path:
        return self.folder / f"{int(file_id)}.jpg"

    def view(self) -> list[dict]:
        rows = self.db.all("SELECT * FROM files ORDER BY created_at DESC, id DESC")
        return [{"id": r["id"], "owner": f"{r['owner_kind']}:{r['owner_id']}", "name": r["name"], "kind": r["kind"],
                 "url": r["airtable_url"], "thumb": self.thumb_path(r["id"]).exists(), "created_at": r["created_at"]}
                for r in rows]

    def _owner(self, owner: str) -> tuple[str, int, dict]:
        kind, _, raw = str(owner or "").partition(":")
        if kind not in ("thing", "task") or not raw.isdigit():
            raise ValidationError("Choose the task, place or thing the file belongs to")
        if kind == "thing":
            row = self.db.one("SELECT * FROM things WHERE id = ?", (int(raw),))
        else:
            row = self.db.one("SELECT * FROM items WHERE id = ?", (int(raw),))
        if not row:
            raise NotFound("That task, place or thing isn't there any more")
        return kind, row["id"], row

    async def add(self, data: dict) -> dict:
        if not self.airtable:
            raise ValidationError("Add your Airtable token and base in the Stimworld app's Configuration first")
        kind_of_owner, owner_id, owner = self._owner(data.get("owner"))
        kind = data.get("kind") or "Photo"
        if kind not in TYPES:
            raise ValidationError("A file is a photo, receipt, warranty or manual")
        try:
            body = base64.b64decode(str(data.get("data") or ""), validate=True)
            thumb = base64.b64decode(str(data.get("thumb") or ""), validate=True) if data.get("thumb") else b""
        except (binascii.Error, ValueError):
            raise ValidationError("That file didn't arrive whole. Try again.") from None
        if not body:
            raise ValidationError("Choose a file")
        if len(thumb) > THUMB_MAX:
            thumb = b""
        title = owner["name"] if kind_of_owner == "thing" else owner["title"]
        name = " ".join(str(data.get("name") or f"{kind}: {title}").split())[:200]
        content_type = str(data.get("content_type") or "application/octet-stream")[:100]
        filename = str(data.get("filename") or "file")[:200]
        asset = plant = None
        if kind_of_owner == "thing":
            details = json.loads(owner["details"] or "{}")
            record = details.get("airtable_record")
            if owner["kind"] == "plant":
                plant = record
            elif owner["kind"] in ("thing", "group"):
                if not record:
                    # every file on a thing hangs on its Assets record in Airtable: make one the first time
                    record = await self.airtable.create_asset(owner["name"])
                    details["airtable_record"] = record
                    self.db.run("UPDATE things SET details = ? WHERE id = ?", (json.dumps(details), owner_id))
                asset = record
        made = await self.airtable.add_file(
            name=name, kind=kind, owner=f"{kind_of_owner}:{owner_id}", day=self.work.today().isoformat(),
            data=body, content_type=content_type, filename=filename, asset=asset, plant=plant)
        cur = self.db.run(
            "INSERT INTO files (owner_kind, owner_id, name, kind, content_type, airtable_id, airtable_url, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (kind_of_owner, owner_id, name, kind, content_type, made["id"], made["url"], self.work._now_iso()))
        if thumb:
            self.folder.mkdir(parents=True, exist_ok=True)
            self.thumb_path(cur.lastrowid).write_bytes(thumb)
        return next(f for f in self.view() if f["id"] == cur.lastrowid)

    async def pull_plant_guides(self) -> int:
        """Once, when Airtable is first set up: copy each plant's care guide into Stimworld."""
        if not self.airtable or self.db.kv_get("plant_guides_pulled"):
            return 0
        guides = await self.airtable.plant_guides()
        n = 0
        for ref, text in guides.items():
            row = self.db.one("SELECT id, details FROM things WHERE airtable_id = ?", (ref,))
            if not row:
                continue
            details = json.loads(row["details"] or "{}")
            if not details.get("care_guide"):
                details["care_guide"] = text[:20000]
                self.db.run("UPDATE things SET details = ? WHERE id = ?", (json.dumps(details), row["id"]))
                n += 1
        self.db.kv_set("plant_guides_pulled", True)
        return n

    async def remove(self, file_id: int) -> dict:
        row = self.db.one("SELECT * FROM files WHERE id = ?", (int(file_id),))
        if not row:
            raise NotFound("That file isn't there any more")
        if row["airtable_id"] and self.airtable:
            try:
                await self.airtable.delete_file(row["airtable_id"])
            except AirtableError as err:
                if "couldn't find" not in str(err):
                    raise
        self.db.run("DELETE FROM files WHERE id = ?", (row["id"],))
        self.thumb_path(row["id"]).unlink(missing_ok=True)
        return row
