"""One connections list for everything: tasks, things (places, people, things) and meetings.

Every connection joins two ends, each ("task" | "thing" | "meeting", id), with a kind:

- connected:    the default; any two ends. Stored once, whichever way round it was made.
- dependency:   a task waits on a task, thing or meeting.
- subtask:      a task is part of another (one parent). Asana mirrors it.
- leads_to:     a task leads to a task or a meeting.
- where:        a task or meeting happens at a thing (a place). A task can have several; one is its
                main place, copied to items.thing_id for the rules, the floor map and the Blueprint.
- get:          a task's list of things (or tasks) to get.
- connects_via, member_of, lent_to: the Blueprint's ties between things.

"a" is the end the connection reads from ("Drill connects via Hub", "Sweep is in the Garage").
Every read of connections goes through this class, so who-can-see-what (step 3) has one place.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Iterable

from .work import ValidationError

if TYPE_CHECKING:
    from .work import Work

END_KINDS = ("task", "thing", "meeting")
ANY = set(END_KINDS)
ALLOWED: dict[str, tuple[set[str], set[str]]] = {
    "connected": (ANY, ANY),
    "dependency": ({"task"}, ANY),
    "subtask": ({"task"}, {"task"}),
    "leads_to": ({"task"}, {"task", "meeting"}),
    "where": ({"task", "meeting"}, {"thing"}),
    "get": ({"task"}, {"thing", "task"}),
    "connects_via": ({"thing"}, {"thing"}),
    "member_of": ({"thing"}, {"thing"}),
    "lent_to": ({"thing"}, {"thing"}),
}
KINDS = tuple(ALLOWED)
# what the "a" end sees, and what the "b" end sees
LABELS: dict[str, tuple[str, str]] = {
    "connected": ("Connected", "Connected"),
    "dependency": ("Waiting on", "Needed for"),
    "subtask": ("Part of", "Subtasks"),
    "leads_to": ("Leads to", "Led to by"),
    "where": ("Where", "Here"),
    "get": ("To get", "Get on"),
    "connects_via": ("Connects via", "Connected through"),
    "member_of": ("Member of", "Members"),
    "lent_to": ("Lent to", "Borrowing"),
}
FIELDS = ("ticked", "ticked_changed", "main", "auto_waiting", "lead_days", "origin", "note")

End = tuple[str, int]


class LinkError(ValidationError):
    pass


def as_end(value: Any) -> End:
    """("task", 3), {"kind": "task", "id": 3} or "task:3", checked."""
    if isinstance(value, dict):
        kind, ident = value.get("kind"), value.get("id")
    elif isinstance(value, str) and ":" in value:
        kind, ident = value.split(":", 1)
    else:
        kind, ident = value
    try:
        ident = int(ident)
    except (TypeError, ValueError):
        raise LinkError("Choose what to connect it to") from None
    if kind not in END_KINDS:
        raise LinkError("Choose a task, thing or meeting")
    return kind, ident


class Connections:
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db

    # ----- what's at an end -----

    def _exists(self, end: End) -> dict:
        kind, ident = end
        if kind == "task":
            row = self.db.one("SELECT id, title, status FROM items WHERE id = ?", (ident,))
            if not row or row["status"] == "gone":
                raise LinkError("That task isn't there any more")
        elif kind == "thing":
            row = self.db.one("SELECT id FROM things WHERE id = ?", (ident,))
            if not row:
                raise LinkError("That isn't in the Blueprint any more")
        else:
            row = self.db.one("SELECT id FROM meetings WHERE id = ?", (ident,))
            if not row:
                raise LinkError("That meeting isn't there any more")
        return row

    def ends_info(self, ends: Iterable[End]) -> dict[End, dict]:
        """Title, status and a short line under it, for each end that's still there (gone tasks left out)."""
        ends = set(ends)
        out: dict[End, dict] = {}
        for kind, table, cols in (("task", "items", "id, title, status, thing_id"),
                                  ("thing", "things", "id, name AS title, status, kind AS thing_kind, parent_id"),
                                  ("meeting", "meetings", "id, title, start, done, off_calendar, series_key")):
            ids = [i for k, i in ends if k == kind]
            if not ids:
                continue
            marks = ",".join("?" * len(ids))
            for r in self.db.all(f"SELECT {cols} FROM {table} WHERE id IN ({marks})", ids):
                if kind == "task" and r["status"] == "gone":
                    continue
                out[(kind, r["id"])] = {"kind": kind, "id": r["id"], "title": r["title"],
                                        "status": r.get("status") or ("done" if r.get("done") else "open"),
                                        "sub": self._sub(kind, r)}
        return out

    def _sub(self, kind: str, r: dict) -> str | None:
        if kind == "thing" and r.get("parent_id"):
            p = self.db.one("SELECT name FROM things WHERE id = ?", (r["parent_id"],))
            return p["name"] if p else None
        if kind == "task" and r.get("thing_id"):
            p = self.db.one("SELECT name FROM things WHERE id = ?", (r["thing_id"],))
            return p["name"] if p else None
        if kind == "meeting":
            meetings = getattr(self.work, "meetings", None)
            return meetings.sub(r) if meetings else (r.get("start") or "Not booked yet")
        return None

    # ----- changing -----

    def add(self, kind: str, a: Any, b: Any, **fields: Any) -> dict:
        if kind not in ALLOWED:
            raise LinkError("Choose how they're connected")
        a, b = as_end(a), as_end(b)
        if a == b:
            raise LinkError("Something can't connect to itself")
        froms, tos = ALLOWED[kind]
        if a[0] not in froms or b[0] not in tos:
            raise LinkError("Those two can't be connected that way")
        self._exists(a)
        self._exists(b)
        if kind == "connected" and b < a:
            a, b = b, a  # one row either way round
        exists = self.find(kind, a, b)
        if exists:
            if fields.get("origin") and exists["origin"] != fields["origin"]:
                self.db.run("UPDATE connections SET origin = ? WHERE id = ?", (fields["origin"], exists["id"]))
                exists["origin"] = fields["origin"]
            return exists
        cols = {k: v for k, v in fields.items() if k in FIELDS and v is not None}
        names = ", ".join(["kind", "a_kind", "a_id", "b_kind", "b_id", "created_at", *cols])
        values = [kind, a[0], a[1], b[0], b[1], self.work._now_iso(), *cols.values()]
        cur = self.db.run(f"INSERT INTO connections ({names}) VALUES ({', '.join('?' * len(values))})", values)
        return self.get(cur.lastrowid)

    def find(self, kind: str, a: End, b: End) -> dict | None:
        return self.db.one("SELECT * FROM connections WHERE kind = ? AND a_kind = ? AND a_id = ? AND b_kind = ? AND b_id = ?",
                           (kind, a[0], a[1], b[0], b[1]))

    def get(self, connection_id: int) -> dict | None:
        return self.db.one("SELECT * FROM connections WHERE id = ?", (int(connection_id),))

    def set(self, connection_id: int, **fields: Any) -> None:
        cols = {k: v for k, v in fields.items() if k in FIELDS}
        if cols:
            self.db.run(f"UPDATE connections SET {', '.join(f'{k} = ?' for k in cols)} WHERE id = ?",
                        [*cols.values(), int(connection_id)])

    def remove(self, connection_id: int) -> dict | None:
        row = self.get(connection_id)
        if row:
            self.db.run("DELETE FROM connections WHERE id = ?", (row["id"],))
        return row

    def drop_end(self, end: End) -> int:
        """Remove every connection of a thing or meeting that's being deleted."""
        kind, ident = end
        return self.db.run("DELETE FROM connections WHERE (a_kind = ? AND a_id = ?) OR (b_kind = ? AND b_id = ?)",
                           (kind, ident, kind, ident)).rowcount

    # ----- reading -----

    def rows(self, kind: str | None = None, a: End | None = None, b: End | None = None) -> list[dict]:
        where, params = [], []
        if kind:
            where.append("kind = ?")
            params.append(kind)
        for side, end in (("a", a), ("b", b)):
            if end:
                where.append(f"{side}_kind = ? AND {side}_id = ?")
                params += [end[0], end[1]]
        return self.db.all(f"SELECT * FROM connections WHERE {' AND '.join(where) or '1'} ORDER BY id", params)

    def for_end(self, end: Any, kinds: Iterable[str] | None = None) -> list[dict]:
        """Everything connected to this end, both ways round, skipping ends that are gone."""
        end = as_end(end)
        kinds = list(kinds) if kinds else None
        sql = "SELECT * FROM connections WHERE ((a_kind = ? AND a_id = ?) OR (b_kind = ? AND b_id = ?))"
        params: list[Any] = [end[0], end[1], end[0], end[1]]
        if kinds:
            sql += f" AND kind IN ({','.join('?' * len(kinds))})"
            params += kinds
        rows = self.db.all(sql + " ORDER BY id", params)
        sides = [("a", (r["b_kind"], r["b_id"])) if (r["a_kind"], r["a_id"]) == end else ("b", (r["a_kind"], r["a_id"]))
                 for r in rows]
        info = self.ends_info(other for _, other in sides)
        out = []
        for r, (side, other) in zip(rows, sides):
            if other not in info:
                continue
            out.append({"id": r["id"], "kind": r["kind"], "label": LABELS[r["kind"]][0 if side == "a" else 1],
                        "side": side, "other": info[other], "ticked": r["ticked"], "main": r["main"],
                        "origin": r["origin"], "note": r["note"], "lead_days": r["lead_days"]})
        return out

    # ----- To get lists -----

    def tick(self, connection_id: int, ticked: bool) -> dict:
        """Tick (or untick) one entry on a task's To get list. A thing ticked off the wish list is Owned;
        a task ticked is done. Unticking undoes only what ticking changed. Nothing finishes the trip
        itself: all_got says when there's nothing left to get."""
        row = self.get(connection_id)
        if not row or row["kind"] != "get":
            raise LinkError("That isn't on a list to get any more")
        ticked = bool(ticked)
        with self.db.tx():
            changed = row["ticked_changed"]
            now = self.work._now_iso()
            if row["b_kind"] == "thing":
                thing = self.db.one("SELECT status FROM things WHERE id = ?", (row["b_id"],))
                if ticked and not row["ticked"]:
                    changed = int(bool(thing) and thing["status"] == "wishlist")
                    if changed:
                        self.db.run("UPDATE things SET status = 'owned', updated_at = ? WHERE id = ?", (now, row["b_id"]))
                elif not ticked and row["ticked"] and changed:
                    self.db.run("UPDATE things SET status = 'wishlist', updated_at = ? WHERE id = ? AND status = 'owned'",
                                (now, row["b_id"]))
                    changed = 0
            else:
                item = self.db.one("SELECT status FROM items WHERE id = ?", (row["b_id"],))
                if item and ticked and item["status"] == "open":
                    self.work.complete(row["b_id"])
                elif item and not ticked and item["status"] == "done":
                    self.work.reopen(row["b_id"])
            self.set(row["id"], ticked=int(ticked), ticked_changed=changed)
        return {"connection": self.get(row["id"]), "all_got": self.all_got(row["a_id"])}

    def to_get(self, item_ids: list[int]) -> dict[int, list[dict]]:
        """Each task's To get list, in the order things were added."""
        out: dict[int, list[dict]] = {}
        if not item_ids:
            return out
        marks = ",".join("?" * len(item_ids))
        rows = self.db.all(f"SELECT * FROM connections WHERE kind = 'get' AND a_kind = 'task' AND a_id IN ({marks}) "
                           "ORDER BY id", list(item_ids))
        info = self.ends_info((r["b_kind"], r["b_id"]) for r in rows)
        for r in rows:
            other = info.get((r["b_kind"], r["b_id"]))
            if other:
                out.setdefault(r["a_id"], []).append({"connection": r["id"], "other": other, "ticked": r["ticked"]})
        return out

    def all_got(self, item_id: int, entries: list[dict] | None = None) -> bool:
        entries = self.to_get([item_id]).get(item_id, []) if entries is None else entries
        return bool(entries) and all(e["ticked"] for e in entries)

    # ----- Connect's search box -----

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

    def search(self, from_end: Any, q: str = "", limit: int = 20) -> dict:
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

    # ----- the outline -----

    def outline(self, end: Any, came_from: Any = None, seen: Iterable[Any] = ()) -> dict:
        """One level of the connections view: what's inside this end, then its connections grouped by kind.
        The end it was opened from isn't listed; ends already open higher up say so instead of opening."""
        end = as_end(end)
        top = self.ends_info([end]).get(end)
        if not top:
            raise LinkError("That isn't there any more")
        came = as_end(came_from) if came_from else None
        seen_set = {as_end(x) for x in seen if x}
        groups: dict[str, dict] = {}
        order: list[str] = []

        def add(label: str, kind: str, other: dict, connection: int | None) -> None:
            ident = (other["kind"], other["id"])
            if ident == came:
                return
            if label not in groups:
                groups[label] = {"kind": kind, "label": label, "count": 0, "rows": []}
                order.append(label)
            g = groups[label]
            g["count"] += 1
            row = {"end": other, "connection": connection}
            if ident in seen_set:
                row["shown_above"] = True
            else:
                row["inside"] = self._inside_count(ident, exclude=end)
            g["rows"].append(row)

        if end[0] == "thing":
            kids = [("thing", r["id"]) for r in self.db.all(
                "SELECT id FROM things WHERE parent_id = ? ORDER BY sort_order, name COLLATE NOCASE", (end[1],))]
            info = self.ends_info(kids)
            for k in kids:
                if k in info:
                    add("Inside", "inside", info[k], None)
        entries = self.for_end(end)
        contents = [e for e in entries if e["label"] == "Subtasks"]
        for e in contents + [e for e in entries if e["label"] != "Subtasks"]:
            add(e["label"], e["kind"], e["other"], e["id"])
        return {"top": top, "groups": [groups[label] for label in order]}

    def _inside_count(self, end: End, exclude: End) -> int:
        n = sum(1 for e in self.for_end(end) if (e["other"]["kind"], e["other"]["id"]) != exclude)
        if end[0] == "thing":
            n += self.db.one("SELECT COUNT(*) AS n FROM things WHERE parent_id = ?", (end[1],))["n"]
        return n


def _stamp(updated: Any) -> float:
    from datetime import datetime
    try:
        return datetime.fromisoformat(str(updated)).timestamp()
    except ValueError:
        return 0.0
