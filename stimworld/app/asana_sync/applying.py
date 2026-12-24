"""Bringing tasks in (asana_sync)
For: bringing the chosen Asana tasks into Stimworld, with their streams, importance and links.
Remember: a task finished in Asana is marked done here directly, with its own activity row, and its connections follow."""

from __future__ import annotations

import json
from .config import _iso, log
from .fields import descendants


class ApplyPart:
    def apply(self) -> bool:
        cfg = self.config()
        if not cfg["enabled"]:
            # turned off: Asana's tasks leave your lists (they come back if it's turned on again)
            rows = self.db.all("SELECT id FROM items WHERE source = 'asana' AND status = 'open'")
            if rows:
                with self.db.tx():
                    for row in rows:
                        self.db.run("UPDATE items SET status = 'gone', updated_at = ? WHERE id = ?", (_iso(self.clock()), row["id"]))
            return bool(rows)
        sel = self.select(cfg)
        now = _iso(self.clock())
        chosen = {t["gid"]: t for t in sel["chosen"]}
        baseline = not self.db.kv_get("asana_baseline")
        changed = False
        self._refs = self._refs_map()

        def ids() -> dict[str, int]:
            return {r["source_id"]: r["id"] for r in self.db.all(
                "SELECT id, source_id FROM items WHERE source = 'asana' AND status IN ('open', 'done', 'archived')")}

        self._ids = ids()
        with self.db.tx():
            top = list(chosen.items())
            top_gids = set(chosen)
            for _ in range(2):  # again when tasks are new, so each knows which of the others are here
                for gid, t in top:
                    changed = self._upsert(t, cfg, sel, now, baseline) or changed
                    # your subtasks of it come in too, all the way down (subtasks of subtasks), as its
                    # subtasks here, just under it in the order, in its stream
                    rank = sel["rank"].get(gid)
                    for j, child in enumerate(descendants(gid, sel["nested"], skip=top_gids)):
                        chosen[child["gid"]] = child
                        changed = self._upsert(child, cfg, sel, now, baseline, parent=t,
                                               rank=None if rank is None else rank - 0.001 * (j + 1)) or changed
                fresh = ids()
                if fresh == self._ids:
                    break
                self._ids = fresh
            # known items whose task left the slice, was completed or came back
            for row in self.db.all("SELECT * FROM items WHERE source = 'asana' AND status IN ('open', 'done', 'gone')"):
                extra = json.loads(row["extra"] or "{}")
                if extra.get("deleted") or extra.get("push") or row["source_id"] in chosen:
                    continue
                t = sel["by_gid"].get(row["source_id"])
                if t and t.get("completed") and row["status"] == "open":
                    self._done_in_asana(row["id"], now)
                    changed = True
                elif row["status"] == "open":
                    # out of the slice (moved out, re-prioritised, reassigned): off the lists, quietly
                    self.db.run("UPDATE items SET status = 'gone', updated_at = ? WHERE id = ?", (now, row["id"]))
                    self.work.log("left", row["id"], {"source": "asana"})
                    changed = True
            changed = self._links(chosen) or changed
            if baseline:
                self.db.kv_set("asana_baseline", now)
        return changed

    def _done_in_asana(self, item_id: int, now: str) -> None:
        self.db.run("UPDATE items SET status = 'done', completed_at = ?, completed_by = 'source', in_progress = 0, "
                    "waiting = 0, watching = 0, ongoing = 0, focus_day = NULL, updated_at = ? WHERE id = ?",
                    (now, now, item_id))
        self.work.log("completed", item_id, {"by": "asana"})
        self.work.links.after_complete(item_id)

    def _links(self, chosen: dict[str, dict]) -> bool:
        """Asana's own subtasks and dependencies, between tasks that are both here, as connections.
        They follow Asana: added when Asana has them, gone when it doesn't. Ones you make here stay."""
        from ..links import LinkError
        ids = {r["source_id"]: r["id"] for r in self.db.all(
            "SELECT id, source_id FROM items WHERE source = 'asana' AND status IN ('open', 'done', 'archived')")}
        want: set[tuple[str, int, int]] = set()
        for gid, t in chosen.items():
            me = ids.get(gid)
            if not me:
                continue
            parent = ids.get((t.get("parent") or {}).get("gid") or "")
            if parent:
                want.add(("subtask", me, parent))
            for d in t.get("dependencies") or []:
                other = ids.get(d.get("gid") or "")
                if other:
                    want.add(("dependency", me, other))
            for d in t.get("dependents") or []:
                other = ids.get(d.get("gid") or "")
                if other:
                    want.add(("dependency", other, me))
        have = {(r["kind"], r["item_id"], r["target_id"]): r["id"] for r in self.work.links.asana_rows()}
        changed = False
        for key, link_id in have.items():
            if key not in want:
                self.work.links.remove(link_id)
                changed = True
        for kind, a, b in want - set(have):
            try:
                self.work.links.add(kind, a, b, origin="asana")
                changed = True
            except LinkError as err:
                log.info("Asana %s link %s -> %s skipped: %s", kind, a, b, err)
        return changed

    def _stream(self, t: dict, cfg: dict) -> dict | None:
        for m in t.get("memberships") or []:
            key = cfg["project_streams"].get((m.get("project") or {}).get("gid") or "")
            if key:
                found = self.work.find_stream(key)
                if found:
                    return found
        return self.work.find_stream(cfg["default_stream"]) if cfg["default_stream"] else None

    def _importance(self, s: float | None, cfg: dict) -> str:
        if s is None:
            return "normal"
        if cfg["critical_at"] is not None and s >= cfg["critical_at"]:
            return "critical"
        if cfg["high_at"] is not None and s >= cfg["high_at"]:
            return "high"
        return "normal"

    def _gid(self, item_id: int) -> str | None:
        row = self.db.one("SELECT source, source_id FROM items WHERE id = ?", (int(item_id),))
        return row["source_id"] if row and row["source"] == "asana" and row["source_id"] else None
