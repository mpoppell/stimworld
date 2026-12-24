"""Writing to Asana (asana_sync)
For: sending titles, notes, subtasks and links back to Asana.
Remember: titles and notes go to Asana only on Sync to Asana; completions and connections go soon after the change."""

from __future__ import annotations

import json
from ..asana import AsanaError
from ..work import due_day
from .fields import NOTES_MAX, field
from .config import _iso


class PushPart:
    async def _push(self) -> bool:
        rows = self.db.all("SELECT * FROM items WHERE source = 'asana' AND json_extract(extra, '$.push') IS NOT NULL")
        sent = False
        for row in rows:
            extra = json.loads(row["extra"] or "{}")
            if row["status"] in ("done", "open"):
                done = row["status"] == "done"
                task = await self.client.set_completed(row["source_id"], done)
                self._store([task], replace=False)
            extra.pop("push", None)
            self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), row["id"]))
            sent = True
        return sent

    async def push_soon(self) -> bool:
        """Send waiting changes now, without reading the whole feed."""
        if not self.client:
            return False
        async with self._lock:
            try:
                return await self._push()
            except AsanaError as err:
                self._set_status(ok=False, error=str(err), at=_iso(self.clock()))
                return False

    async def _reread(self, *gids: str) -> None:
        """Read tasks again after changing them, so the next apply sees Asana as it now is."""
        tasks = [await self.client.task(g) for g in dict.fromkeys(g for g in gids if g)]
        self._store(tasks, replace=False)

    async def mirror_link(self, kind: str, item_id: int, target_id: int, adding: bool) -> bool:
        """Make (or undo) a subtask or dependency in Asana too, when both tasks are from Asana.
        A task of yours made a subtask of an Asana task goes to Asana as a new subtask first.
        True if Asana now has it (the connection here then follows Asana)."""
        if not self.client or kind not in ("subtask", "dependency"):
            return False
        a, b = self._gid(item_id), self._gid(target_id)
        async with self._lock:
            if kind == "subtask" and b and not a and adding:
                a = await self._send_new_subtask(item_id, b)
                if not a:
                    return False
            if not a or not b:
                return False
            if kind == "dependency":
                if adding:
                    await self.client.add_dependency(a, b)
                else:
                    await self.client.remove_dependency(a, b)
                await self._reread(a, b)
            else:
                task = await self.client.set_parent(a, b if adding else None)
                self._store([task], replace=False)
            self.apply()
        return True

    async def _send_new_subtask(self, item_id: int, parent: str) -> str | None:
        """A task made here becomes a subtask in Asana (assigned to you), and from then on is that task."""
        row = self.db.one("SELECT * FROM items WHERE id = ?", (int(item_id),))
        if not row or row["source"] != "local" or row["status"] != "open":
            return None
        due = due_day(row["due"], self.work.tz).isoformat() if row["due"] else None
        task = await self.client.add_subtask(parent, row["title"], row["description"] or "", due)
        self._store([task], replace=False)
        now = _iso(self.clock())
        self.db.run("UPDATE items SET key = ?, source = 'asana', source_id = ?, source_title = ?, source_status = 'open', "
                    "source_due = ?, source_seen_at = ?, link = ?, updated_at = ? WHERE id = ?",
                    (f"asana:task:{task['gid']}", task["gid"], row["title"], task.get("due_at") or task.get("due_on"), now,
                     task.get("permalink_url"), now, row["id"]))
        self.work.log("sent", row["id"], {"to": "asana"})
        return task["gid"]

    async def set_notes(self, item_id: int, name: str, text: str) -> None:
        """Change a notes field (or the description) in Asana."""
        if not self.client:
            raise AsanaError("Asana isn't connected")
        gid = self._gid(item_id)
        if not gid:
            raise AsanaError("That task isn't from Asana")
        text = str(text or "")[:NOTES_MAX]
        if name == "Description":
            data = {"notes": text}
        else:
            stored = self.db.one("SELECT data FROM asana_tasks WHERE gid = ?", (gid,))
            f = field(json.loads(stored["data"]), name) if stored else None
            if not f or not f.get("gid"):
                raise AsanaError(f"That task has no {name} field in Asana")
            data = {"custom_fields": {f["gid"]: text}}
        async with self._lock:
            task = await self.client.update(gid, data)
            self._store([task], replace=False)
            self.apply()

    async def set_title(self, item_id: int, title: str) -> None:
        """Rename the task in Asana (Sync to Asana). A subtask shown on its own as "Parent › Name"
        keeps the parent part here: only the name goes. Afterwards the title here follows Asana again."""
        if not self.client:
            raise AsanaError("Asana isn't connected")
        gid = self._gid(item_id)
        if not gid:
            raise AsanaError("That task isn't from Asana")
        stored = self.db.one("SELECT data FROM asana_tasks WHERE gid = ?", (gid,))
        parent = ((json.loads(stored["data"]) if stored else {}).get("parent") or {}).get("name") or ""
        name = " ".join(str(title or "").split())
        prefix = f"{parent.strip()[:120]} ›"
        if parent and (name == prefix or name.startswith(prefix + " ")):
            name = name[len(prefix):].strip()
        if not name:
            raise AsanaError("Give the task a name")
        async with self._lock:
            task = await self.client.update(gid, {"name": name[:1024]})
            row = self.db.one("SELECT source_title FROM items WHERE id = ?", (item_id,))
            if row and row["source_title"]:  # no longer "renamed here": the new Asana name comes in
                self.db.run("UPDATE items SET title = ? WHERE id = ?", (row["source_title"], item_id))
            self._store([task], replace=False)
            self.apply()

    async def set_subtask(self, gid: str, completed: bool) -> None:
        if not self.client:
            raise AsanaError("Asana isn't connected")
        async with self._lock:
            task = await self.client.set_completed(gid, completed)
            self._store([task], replace=False)
            self.apply()
