"""Search (connections)
For: Connect's one search box: what to connect to, and what it could create.
Remember: results never include what's already connected or the end itself."""

from __future__ import annotations

from typing import Any
from .kinds import End, _stamp, as_end


class SearchingPart:
    def _neighbours(self, end: End) -> set[End]:
        """What's near an end: its place and what shares it, its parent and children, what it connects to."""
        near: set[End] = set()
        for e in self.for_end(end):
            near.add((e["other"]["kind"], e["other"]["id"]))
        kind, ident = end
        places: set[int] = set()
        if kind == "task":
            places = {r["b_id"] for r in self.rows("where", a=end)}
        elif kind == "thing":
            row = self.db.one("SELECT parent_id FROM things WHERE id = ?", (ident,))
            places = {ident} | ({row["parent_id"]} if row and row["parent_id"] else set())
        for p in places:
            near.add(("thing", p))
            near |= {("thing", r["id"]) for r in self.db.all("SELECT id FROM things WHERE parent_id = ?", (p,))}
            near |= {("task", r["a_id"]) for r in self.rows("where", b=("thing", p))}
        near.discard(end)
        return near

    def search(self, from_end: Any, q: str = "", limit: int = 20, medicines: bool = True) -> dict:
        """Tasks, things and meetings to connect to, likeliest first: near this one, then changed in the last
        30 days, then the rest. Under 2 letters, only near and recent ones. When nothing is called exactly
        that, offer to make a new task, thing or meeting by that name."""
        end = as_end(from_end)
        q = " ".join(str(q or "").split())
        needle = q.lower()
        since = self.work._now_iso()[:10]
        try:
            from datetime import date, timedelta
            since = (date.fromisoformat(since) - timedelta(days=30)).isoformat()
        except ValueError:
            pass
        like = f"%{needle}%"
        found: list[tuple[str, int, str]] = []  # kind, id, updated
        found += [("task", r["id"], r["updated_at"]) for r in self.db.all(
            "SELECT id, updated_at FROM items WHERE status = 'open' AND lower(title) LIKE ? ORDER BY updated_at DESC "
            "LIMIT 400", (like,))]
        found += [("thing", r["id"], r["updated_at"]) for r in self.db.all(
            "SELECT id, updated_at FROM things WHERE status != 'gone' AND lower(name) LIKE ? ORDER BY updated_at DESC "
            "LIMIT 400", (like,))]
        found += [("meeting", r["id"], r["updated_at"]) for r in self.db.all(
            "SELECT id, updated_at FROM meetings WHERE lower(title) LIKE ? ORDER BY updated_at DESC LIMIT 200", (like,))]
        if medicines:  # Health's: the route turns this off for anyone but Everything accounts
            found += [("medicine", i, "") for i, name in self.medicines().items() if needle in name.lower() and needle]
        near = self._neighbours(end)
        ranked = []
        for kind, ident, updated in found:
            if (kind, ident) == end:
                continue
            rank = 0 if (kind, ident) in near else 1 if str(updated or "")[:10] >= since else 2
            if len(needle) < 2 and rank == 2:
                continue
            ranked.append((rank, -_stamp(updated), kind, ident))
        ranked.sort()
        picks = [(k, i) for _, _, k, i in ranked[:limit]]
        info = self.ends_info(picks)
        results = [info[p] for p in picks if p in info]
        exact = any(r["title"].lower() == needle for r in results)
        create = [] if len(needle) < 2 or exact else [{"new": k, "title": q} for k in ("task", "thing", "meeting")]
        return {"results": results, "create": create}
