"""The register behind the Blueprint: the home's places and things in one tree (home, floors, rooms,
zones, things inside things), the ties that aren't "inside" (a bulb connects via a hub, a thing is in a
group, a thing is lent to someone), and a one-time import from Airtable."""

from __future__ import annotations

import json
import re
from typing import Any

from .db import NotFound
from .work import ValidationError, Work, safe_link

PLACE_KINDS = ("home", "floor", "room", "zone", "outside", "place", "person")
THING_KINDS = ("thing", "plant", "group")
KINDS = PLACE_KINDS + THING_KINDS
STATUSES = ("owned", "wishlist", "sell", "lent", "gone")
TIE_KINDS = ("connects_via", "member_of", "lent_to")
# what details can hold; anything else is dropped
DETAIL_FIELDS = {
    "notes": 20000, "width": 0, "depth": 0, "height": 0, "cost": 0, "estimated_cost": 0, "supplier": 200,
    "purchase_date": 10, "serial": 200, "warranty_expiry": 10, "link": 2000, "entity_id": 200,
    "botanical_name": 200, "common_name": 200, "plant_type": 100, "placement": 200, "sun": 200,
    "pruning": 200, "fertiliser": 500, "spacing": 100, "plant_height": 100, "plant_width": 100,
    "growth_speed": 100, "size_notes": 2000, "shape": 100, "floor_area": 0, "airtable_record": 100, "map_room": 40,
    "native": 100, "growth_habit": 200, "root_style": 100, "leaf_colour": 100, "flower_colour": 100, "berry_colour": 100,
    "flower_type": 100, "flower_season": 200, "berry_season": 200, "tolerances": 200, "care_guide": 20000,
}


CUSTOM_KEY = re.compile(r"^x_[a-z0-9_]{1,40}$")
FIELD_TYPES = ("text", "number", "date", "url", "longtext", "select")
BUILT_IN_COLUMNS = ("name", "kind", "where", "status", "open", "files", "width", "depth", "height", "supplier", "cost",
                    "purchase_date", "warranty_expiry", "serial", "entity_id", "botanical_name", "placement", "link", "notes",
                    "estimated_cost", "plant_type", "sun", "plant_height", "plant_width", "spacing", "growth_speed", "pruning", "fertiliser",
                    "native", "growth_habit", "root_style", "leaf_colour", "flower_colour", "flower_type", "flower_season", "berry_colour",
                    "berry_season", "tolerances", "size_notes", "care_guide")


BARE_DOMAIN = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+(/\S*)?$", re.I)


def _clean_details(raw: Any, before: dict | None = None, link_keys: set[str] = frozenset()) -> dict:
    out = dict(before or {})
    if raw is None:
        return out
    if not isinstance(raw, dict):
        raise ValidationError("Details are a set of named values")
    for key, value in raw.items():
        if key not in DETAIL_FIELDS and not CUSTOM_KEY.match(str(key)):
            continue
        limit = DETAIL_FIELDS.get(key, 2000)  # your own fields hold text
        if value in (None, ""):
            out.pop(key, None)
        elif key == "link" or key in link_keys:
            out[key] = safe_link(value)
        elif limit == 0:  # a number
            try:
                out[key] = round(float(value), 2)
            except (TypeError, ValueError):
                raise ValidationError(f"{key.replace('_', ' ').capitalize()} is a number") from None
        else:
            out[key] = str(value)[:limit]
    return out


class Register:
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db

    # ----- reading -----

    def _row(self, thing_id: int) -> dict:
        row = self.db.one("SELECT * FROM things WHERE id = ?", (int(thing_id),))
        if not row:
            raise NotFound("That place or thing isn't there any more")
        return row

    @staticmethod
    def _out(r: dict) -> dict:
        return {"id": r["id"], "kind": r["kind"], "name": r["name"], "parent_id": r["parent_id"],
                "sort_order": r["sort_order"], "status": r["status"], "details": json.loads(r["details"] or "{}"),
                "airtable_id": r["airtable_id"], "updated_at": r["updated_at"]}

    @staticmethod
    def _tie_out(r: dict) -> dict:
        return {"id": r["id"], "kind": r["kind"], "from_id": r["a_id"], "to_id": r["b_id"], "note": r["note"]}

    def view(self) -> dict:
        things = [self._out(r) for r in self.db.all("SELECT * FROM things ORDER BY sort_order, name COLLATE NOCASE")]
        ties = [self._tie_out(r) for r in self.db.all(
            f"SELECT * FROM connections WHERE kind IN ({','.join('?' * len(TIE_KINDS))}) ORDER BY id", TIE_KINDS)]
        return {"things": things, "ties": ties, "fields": self.fields(), "labels": self.db.kv_get("register_labels", {}) or {},
                "views": self.views()}

    # ----- saved views: a named way of looking at the Blueprint, for every device -----

    def views(self) -> list[dict]:
        return list(self.db.kv_get("register_views", []) or [])

    def save_view(self, data: dict, view_id: str | None = None) -> dict:
        import secrets
        views = self.views()
        name = " ".join(str(data.get("name") or "").split())[:60]
        setup = data.get("setup")
        if setup is not None and (not isinstance(setup, dict) or len(json.dumps(setup)) > 20000):
            raise ValidationError("That view is too big to save")
        if view_id:
            v = next((v for v in views if v["id"] == view_id), None)
            if not v:
                raise NotFound("That view isn't there any more")
            if name:
                v["name"] = name
            if setup is not None:
                v["setup"] = setup
        else:
            if not name:
                raise ValidationError("Give the view a name")
            v = {"id": secrets.token_hex(4), "name": name, "setup": setup or {}}
            views.append(v)
        self.db.kv_set("register_views", views)
        return v

    def remove_view(self, view_id: str) -> None:
        self.db.kv_set("register_views", [v for v in self.views() if v["id"] != view_id])

    def rename_column(self, key: str, label: Any) -> None:
        """A built-in column's own name, for everyone. An empty name goes back to the usual one."""
        if key not in BUILT_IN_COLUMNS:
            raise NotFound("That column isn't there")
        labels = dict(self.db.kv_get("register_labels", {}) or {})
        text = " ".join(str(label or "").split())[:60]
        if text:
            labels[key] = text
        else:
            labels.pop(key, None)
        self.db.kv_set("register_labels", labels)

    @staticmethod
    def _choices(raw: Any) -> list[str]:
        items = raw if isinstance(raw, list) else str(raw or "").split(",")
        out: list[str] = []
        for c in items:
            c = " ".join(str(c).split())[:60]
            if c and c not in out:
                out.append(c)
        return out[:50]

    # ----- your own fields: extra columns in the Blueprint's table, and in the editor -----

    def fields(self) -> list[dict]:
        return list(self.db.kv_get("register_fields", []) or [])

    def _imported_links(self, details: dict) -> dict:
        """Airtable links were free text: a bare domain gains https://, and anything else that
        isn't a safe link is left out, so one odd link doesn't stop the whole import."""
        out = dict(details)
        for key in {"link"} | self._link_keys():
            value = str(out.get(key) or "").strip()
            if not value:
                continue
            if BARE_DOMAIN.match(value):
                value = "https://" + value
            try:
                out[key] = safe_link(value)
            except ValidationError:
                out.pop(key)
        return out

    def _link_keys(self) -> set[str]:
        return {f["key"] for f in self.fields() if f.get("type") == "url"}

    def add_field(self, data: dict) -> dict:
        label = " ".join(str(data.get("label") or "").split())[:60]
        if not label:
            raise ValidationError("Give the field a name")
        kind = data.get("type") or "text"
        if kind not in FIELD_TYPES:
            raise ValidationError("A field is text, long text, a number, a date, a link or a choice")
        fields = self.fields()
        base = "x_" + (re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_")[:30] or "field")
        key, n = base, 2
        while any(f["key"] == key for f in fields):
            key, n = f"{base}_{n}", n + 1
        field = {"key": key, "label": label, "type": kind}
        if kind == "select":
            field["choices"] = self._choices(data.get("choices"))
        self.db.kv_set("register_fields", [*fields, field])
        return field

    def update_field(self, key: str, data: dict) -> None:
        fields = self.fields()
        f = next((f for f in fields if f["key"] == key), None)
        if not f:
            raise NotFound("That field isn't there any more")
        if "label" in data:
            label = " ".join(str(data.get("label") or "").split())[:60]
            if not label:
                raise ValidationError("Give the field a name")
            f["label"] = label
        if "type" in data:
            if data["type"] not in FIELD_TYPES:
                raise ValidationError("A field is text, long text, a number, a date, a link or a choice")
            f["type"] = data["type"]
        if "choices" in data or f["type"] == "select":
            f["choices"] = self._choices(data.get("choices", f.get("choices")))
        if f["type"] != "select":
            f.pop("choices", None)
        self.db.kv_set("register_fields", fields)

    def remove_field(self, key: str) -> None:
        """Remove the column. Values already typed stay in each thing's details, hidden."""
        self.db.kv_set("register_fields", [f for f in self.fields() if f["key"] != key])

    def thing(self, thing_id: int) -> dict:
        return self._out(self._row(thing_id))

    def _descendants(self, thing_id: int) -> set[int]:
        found: set[int] = set()
        todo = [thing_id]
        while todo:
            kids = [r["id"] for r in self.db.all(
                f"SELECT id FROM things WHERE parent_id IN ({','.join('?' * len(todo))})", todo)]
            todo = [k for k in kids if k not in found]
            found.update(todo)
        return found

    # ----- changing -----

    def _check_parent(self, thing_id: int | None, parent: Any) -> int | None:
        if parent in (None, "", 0):
            return None
        parent_id = self._row(int(parent))["id"]
        if thing_id is not None and (parent_id == thing_id or parent_id in self._descendants(thing_id)):
            raise ValidationError("A thing can't go inside itself")
        return parent_id

    def create(self, data: dict) -> dict:
        name = " ".join(str(data.get("name") or "").split())[:200]
        if not name:
            raise ValidationError("Give it a name")
        kind = data.get("kind") or "thing"
        if kind not in KINDS:
            raise ValidationError("Choose what kind it is")
        status = data.get("status") or "owned"
        if status not in STATUSES:
            raise ValidationError("Status is owned, wish list, to sell, lent or gone")
        parent_id = self._check_parent(None, data.get("parent_id"))
        now = self.work._now_iso()
        top = self.db.one("SELECT MAX(sort_order) AS m FROM things WHERE parent_id IS ?", (parent_id,))
        cur = self.db.run(
            "INSERT INTO things (kind, name, parent_id, sort_order, status, details, airtable_id, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (kind, name, parent_id, (top["m"] or 0) + 1, status, json.dumps(_clean_details(data.get("details"), link_keys=self._link_keys())),
             data.get("airtable_id") or None, now, now))
        return self.thing(cur.lastrowid)

    def update(self, thing_id: int, data: dict) -> dict:
        row = self._row(thing_id)
        changes: dict[str, Any] = {}
        if "name" in data:
            name = " ".join(str(data.get("name") or "").split())[:200]
            if not name:
                raise ValidationError("Give it a name")
            changes["name"] = name
        if "kind" in data:
            if data["kind"] not in KINDS:
                raise ValidationError("Choose what kind it is")
            changes["kind"] = data["kind"]
        if "status" in data:
            if data["status"] not in STATUSES:
                raise ValidationError("Status is owned, wish list, to sell, lent or gone")
            changes["status"] = data["status"]
        if "parent_id" in data:
            changes["parent_id"] = self._check_parent(row["id"], data["parent_id"])
        if "sort_order" in data:
            changes["sort_order"] = float(data["sort_order"])
        if "details" in data:
            changes["details"] = json.dumps(_clean_details(data["details"], json.loads(row["details"] or "{}"), self._link_keys()))
        if changes:
            sets = ", ".join(f"{k} = :{k}" for k in changes)
            self.db.run(f"UPDATE things SET {sets}, updated_at = :now WHERE id = :id",
                        {**changes, "now": self.work._now_iso(), "id": row["id"]})
            if "status" in changes and changes["status"] != row["status"] and getattr(self.work, "rules", None):
                self.work.rules.on_status(row["id"], changes["status"])
        return self.thing(row["id"])

    def delete(self, thing_id: int) -> dict:
        """Remove one place or thing. What was inside it moves up to where it was; its tasks stay, with no place."""
        row = self._row(thing_id)
        with self.db.tx():
            self.db.run("UPDATE things SET parent_id = ? WHERE parent_id = ?", (row["parent_id"], row["id"]))
            self.work.connections.drop_end(("thing", row["id"]))
            self.db.run("DELETE FROM things WHERE id = ?", (row["id"],))
        return self._out(row)

    def tie(self, data: dict) -> dict:
        kind = data.get("kind")
        if kind not in TIE_KINDS:
            raise ValidationError("Choose connects via, part of a group, or lent to")
        a, b = self._row(int(data.get("from_id") or 0))["id"], self._row(int(data.get("to_id") or 0))["id"]
        if a == b:
            raise ValidationError("A thing can't connect to itself")
        if kind == "member_of" and self._row(b)["kind"] != "group":
            raise ValidationError("Choose a group to add it to")
        note = str(data["note"])[:500] if data.get("note") else None
        c = self.work.connections
        made = c.add(kind, ("thing", a), ("thing", b), note=note)
        if made["note"] != note:
            c.set(made["id"], note=note)
        if kind == "lent_to":
            self.db.run("UPDATE things SET status = 'lent' WHERE id = ? AND status = 'owned'", (a,))
        if kind == "lent_to" and getattr(self.work, "rules", None):
            self.work.rules.on_lent(made["id"], a, b)
        return self._tie_out(c.get(made["id"]))

    def untie(self, tie_id: int) -> None:
        row = self.work.connections.get(tie_id)
        if not row or row["kind"] not in TIE_KINDS:
            raise NotFound("That connection isn't there any more")
        with self.db.tx():
            self.work.connections.remove(row["id"])
            if row["kind"] == "lent_to" and not self.work.connections.rows("lent_to", a=("thing", row["a_id"])):
                self.db.run("UPDATE things SET status = 'owned' WHERE id = ? AND status = 'lent'", (row["a_id"],))

    def set_where(self, item_id: int, thing_id: Any, main: bool = True) -> dict:
        """Put a task on a place or thing as its main place (replacing the old main one), add another
        place (main=False), or, with no thing, take it off every place."""
        self.work._raw(item_id)
        c = self.work.connections
        with self.db.tx():
            if thing_id in (None, "", 0):
                self.db.run("DELETE FROM connections WHERE kind = 'where' AND a_kind = 'task' AND a_id = ?", (item_id,))
            else:
                tid = self._row(int(thing_id))["id"]
                if main:
                    self.db.run("DELETE FROM connections WHERE kind = 'where' AND a_kind = 'task' AND a_id = ? AND main = 1",
                                (item_id,))
                made = c.add("where", ("task", item_id), ("thing", tid))
                if main:
                    self._make_main(item_id, made["id"])
            self._sync_main(item_id)
        self.work.log("changed", item_id, {"fields": ["where"]})
        return self.work.item(item_id)

    def thing_from_task(self, item_id: int) -> dict:
        """A copy of a task as a thing on the wish list ("Buy screws"), connected to it. The task stays."""
        task = self.work._raw(item_id)
        details = {"notes": task["description"]} if task.get("description") else {}
        made = self.create({"name": task["title"], "status": "wishlist", "parent_id": task.get("thing_id"),
                            "details": details})
        self.work.connections.add("connected", ("task", task["id"]), ("thing", made["id"]))
        return self.thing(made["id"])

    def set_main_where(self, item_id: int, thing_id: int) -> dict:
        self.work._raw(item_id)
        row = self.work.connections.find("where", ("task", int(item_id)), ("thing", int(thing_id)))
        if not row:
            raise NotFound("That task isn't there")
        with self.db.tx():
            self._make_main(int(item_id), row["id"])
            self._sync_main(int(item_id))
        return self.work.item(item_id)

    def _make_main(self, item_id: int, connection_id: int) -> None:
        self.db.run("UPDATE connections SET main = (id = ?) WHERE kind = 'where' AND a_kind = 'task' AND a_id = ?",
                    (connection_id, item_id))

    def _sync_main(self, item_id: int) -> None:
        """items.thing_id is a copy of the main place (the first place, if none is marked main)."""
        rows = self.work.connections.rows("where", a=("task", item_id))
        main = next((r for r in rows if r["main"]), rows[0] if rows else None)
        if main and not main["main"]:
            self._make_main(item_id, main["id"])
        self.db.run("UPDATE items SET thing_id = ?, updated_at = ? WHERE id = ?",
                    (main["b_id"] if main else None, self.work._now_iso(), item_id))

    # ----- the one-time import -----

    def import_records(self, data: dict) -> dict:
        """Bring in a prepared export: {"things": [{ref, kind, name, parent, status, details}],
        "ties": [{kind, from, to, note}], "tasks": [{ref, title, description, importance, due, where, streams,
        done, completed_at, parent}]}. A ref is the Airtable record id: anything already brought in is
        updated in place, not doubled, so the import can be run again safely."""
        things = list(data.get("things") or [])
        ties = list(data.get("ties") or [])
        tasks = list(data.get("tasks") or [])
        ids: dict[str, int] = {}
        made = updated = 0
        with self.db.tx():
            for t in things:
                ref = str(t.get("ref") or "")
                if not ref:
                    raise ValidationError("Each thing needs its ref")
                existing = self.db.one("SELECT id FROM things WHERE airtable_id = ?", (ref,))
                body = {k: t.get(k) for k in ("kind", "name", "status", "details") if t.get(k) is not None}
                if isinstance(body.get("details"), dict):
                    body["details"] = self._imported_links(body["details"])
                if existing:
                    self.update(existing["id"], body)
                    ids[ref] = existing["id"]
                    updated += 1
                else:
                    ids[ref] = self.create({**body, "airtable_id": ref})["id"]
                    made += 1
            for t in things:  # parents once everything exists; an entry with no "parent" key keeps where it is
                if "parent" not in t:
                    continue
                parent = t.get("parent")
                if parent and parent not in ids:
                    raise ValidationError(f"{t.get('name')}: its parent {parent} isn't in the import")
                self.update(ids[t["ref"]], {"parent_id": ids.get(parent) if parent else None})
            for tie in ties:
                self.tie({"kind": tie.get("kind"), "from_id": ids[tie["from"]], "to_id": ids[tie["to"]],
                          "note": tie.get("note")})
            item_ids: dict[str, int] = {}
            tasks_made = 0
            for task in tasks:
                ref = str(task.get("ref") or "")
                found = next((r["id"] for r in self.db.all(
                    "SELECT id, extra FROM items WHERE extra LIKE ?", (f'%"airtable_id": "{ref}"%',))), None) if ref else None
                if found is None:
                    item = self.work.create_item({"title": task.get("title"), "description": task.get("description"),
                                                  "importance": task.get("importance") or "normal",
                                                  "streams": task.get("streams")})
                    found = item["id"]
                    extra = json.loads(self.db.one("SELECT extra FROM items WHERE id = ?", (found,))["extra"] or "{}")
                    extra["airtable_id"] = ref
                    self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), found))
                    if task.get("due"):
                        self.db.run("UPDATE items SET due = ? WHERE id = ?", (str(task["due"])[:25], found))
                    if task.get("done"):
                        self.db.run("UPDATE items SET status = 'done', completed_at = ?, completed_by = 'import' WHERE id = ?",
                                    (task.get("completed_at") or self.work._now_iso(), found))
                    tasks_made += 1
                where = task.get("where")
                self.set_where(found, ids.get(where) if where else None)
                item_ids[ref] = found
            for task in tasks:
                if task.get("parent") and task["parent"] in item_ids:
                    self.work.links.add("subtask", item_ids[task["ref"]], item_ids[task["parent"]])
            files_added = 0
            for f in data.get("files") or []:  # files already in Airtable: listed here, no upload
                owner = self.db.one("SELECT id FROM things WHERE airtable_id = ?", (str(f.get("thing") or ""),))
                if not owner or not f.get("airtable_url"):
                    continue
                if self.db.one("SELECT 1 FROM files WHERE airtable_url = ? AND name = ?", (f["airtable_url"], f.get("name"))):
                    continue
                self.db.run("INSERT INTO files (owner_kind, owner_id, name, kind, content_type, airtable_id, airtable_url, created_at) "
                            "VALUES ('thing', ?, ?, ?, ?, ?, ?, ?)",
                            (owner["id"], str(f.get("name") or "File")[:200], f.get("kind") or "Photo", f.get("content_type"),
                             f.get("airtable_id"), f["airtable_url"], self.work._now_iso()))
                files_added += 1
        return {"things_added": made, "things_updated": updated, "ties": len(ties), "tasks_added": tasks_made, "files_added": files_added}
