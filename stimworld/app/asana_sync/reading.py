"""Reading from Asana (asana_sync)
For: fetching your tasks and the tasks they refer to, and keeping the copy Stimworld chooses from.
Remember: refresh reads everything again after FULL_EVERY, or when the workspace changes. cut_short in the status
says a read stopped at the page limit, so some of your tasks may be missing."""

from __future__ import annotations

from datetime import datetime
from datetime import timezone
import json
from ..asana import AsanaError
from .config import FEED_VERSION, FULL_EVERY, KEEP_COMPLETED, REF_FRESH, REF_MAX, STATUS_KEY, _iso, log
from .fields import first_dropdown, task_notes


class ReadPart:
    async def refresh(self, full: bool | None = None) -> bool:
        """Update the feed from Asana, send waiting changes, and apply the slice. True if items changed."""
        if not self.client:
            return False
        async with self._lock:
            now = self.clock().astimezone(timezone.utc)
            st = self.db.kv_get(STATUS_KEY, {}) or {}
            try:
                pushed = await self._push()
                ws = self.config()["workspace"] or st.get("workspace")
                if not ws or not st.get("user"):
                    me = await self.client.me()
                    spaces = me.get("workspaces") or []
                    if not spaces:
                        raise AsanaError("Your Asana account has no workspaces.")
                    ws = ws or spaces[0]["gid"]
                    self._set_status(user=me.get("name"), workspaces=[{"gid": w["gid"], "name": w["name"]} for w in spaces],
                                     workspace=ws)
                last_full = st.get("last_full")
                desc = self.config()["description"]
                version = f"{FEED_VERSION}{'+description' if desc else ''}"  # what each read asks for
                due_full = full if full is not None else (
                    not last_full or now - datetime.fromisoformat(last_full) >= FULL_EVERY or st.get("workspace") != ws
                    or st.get("feed_version") != version)
                started = _iso(now)
                if due_full:
                    tasks = await self.client.my_tasks(ws, _iso(now - KEEP_COMPLETED), description=desc)
                    self._store(tasks, replace=True)
                    self._set_status(last_full=started, last_sync=started, workspace=ws, feed_version=version,
                                     cut_short=self.client.cut_short)
                else:
                    since = st.get("last_sync") or started
                    tasks = await self.client.my_tasks(ws, since, since, description=desc)
                    self._store(tasks, replace=False)
                    if self.client.cut_short:  # changes past the limit were missed: read everything next time
                        self._set_status(last_sync=started, last_full=None, cut_short=self.client.cut_short)
                    else:
                        self._set_status(last_sync=started)
            except AsanaError as err:
                log.warning("Asana: %s", err)
                self._set_status(ok=False, error=str(err), at=_iso(self.clock()))
                return False
            try:
                await self._read_refs()
            except AsanaError as err:
                log.warning("Asana: reading tasks in the way: %s", err)
            self._set_status(ok=True, error=None, at=_iso(self.clock()))
            return self.apply() or pushed

    def _ref_gids(self) -> set[str]:
        """Tasks your open tasks depend on, or that depend on them, that aren't yours."""
        mine = {r["gid"] for r in self.db.all("SELECT gid FROM asana_tasks")}
        want = set()
        for t in self.feed():
            if t.get("completed"):
                continue
            for d in (t.get("dependencies") or []) + (t.get("dependents") or []):
                if d.get("gid") and d["gid"] not in mine:
                    want.add(d["gid"])
        return want

    async def _read_refs(self) -> None:
        """Read them from Asana: who has it, when it's due, its status and notes. New ones first, then
        the stalest, a few at a time."""
        want = self._ref_gids()
        now = self.clock()
        with self.db.tx():
            for r in self.db.all("SELECT gid FROM asana_refs"):
                if r["gid"] not in want:
                    self.db.run("DELETE FROM asana_refs WHERE gid = ?", (r["gid"],))
        have = {r["gid"]: r["fetched_at"] for r in self.db.all("SELECT gid, fetched_at FROM asana_refs")}
        due = sorted((g for g in want if g not in have or now - datetime.fromisoformat(have[g]) >= REF_FRESH),
                     key=lambda g: have.get(g, ""))[:REF_MAX]
        for gid in due:
            try:
                task = await self.client.task(gid, ",assignee.name,notes")
            except AsanaError as err:
                if "403" not in str(err) and "404" not in str(err):
                    raise
                task = {"gid": gid, "unavailable": True}  # deleted, or not shared with you
            self.db.run("INSERT INTO asana_refs (gid, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT(gid) DO UPDATE "
                        "SET data = excluded.data, fetched_at = excluded.fetched_at", (gid, json.dumps(task), _iso(now)))

    def _refs_map(self) -> dict[str, dict]:
        return {r["gid"]: json.loads(r["data"]) for r in self.db.all("SELECT gid, data FROM asana_refs")}

    def _ref_info(self, d: dict, cfg: dict, refs: dict, ids: dict) -> dict:
        """What to show about a task in the way: here if it's yours and in Stimworld, else what Asana says."""
        info = {"gid": d["gid"], "name": " ".join(str(d.get("name") or "").split())[:200], "completed": bool(d.get("completed")),
                "here": ids.get(d["gid"]), "link": f"https://app.asana.com/0/0/{d['gid']}"}
        t = refs.get(d["gid"])
        if t and not t.get("unavailable"):
            proj = next(((m.get("project") or {}).get("name") for m in t.get("memberships") or [] if (m.get("project") or {}).get("name")), None)
            info.update(name=" ".join(str(t.get("name") or info["name"]).split())[:200], completed=bool(t.get("completed")),
                        assignee=(t.get("assignee") or {}).get("name"), due=t.get("due_at") or t.get("due_on"),
                        status=first_dropdown(t, cfg), project=proj, parent=(t.get("parent") or {}).get("name"),
                        notes=[n for n in task_notes(t, cfg) if n["text"] and n["name"] != "Description"],
                        modified_at=t.get("modified_at"), link=t.get("permalink_url") or info["link"])
        elif t:
            info["unavailable"] = True
        return info

    def _store(self, tasks: list[dict], replace: bool) -> None:
        now = _iso(self.clock())
        with self.db.tx():
            if replace:
                self.db.run("DELETE FROM asana_tasks")
            for t in tasks:
                self.db.run(
                    "INSERT INTO asana_tasks (gid, data, modified_at, completed, parent_gid, seen_at) VALUES (?, ?, ?, ?, ?, ?) "
                    "ON CONFLICT(gid) DO UPDATE SET data = excluded.data, modified_at = excluded.modified_at, "
                    "completed = excluded.completed, parent_gid = excluded.parent_gid, seen_at = excluded.seen_at",
                    (t["gid"], json.dumps(t), t.get("modified_at"), 1 if t.get("completed") else 0,
                     (t.get("parent") or {}).get("gid"), now))

    def feed(self) -> list[dict]:
        return [json.loads(r["data"]) for r in self.db.all("SELECT data FROM asana_tasks")]
