"""Importing (register)
For: bringing in records from another app, such as the Airtable Home Organizer.
Remember: an import adds and updates; it never deletes."""

from __future__ import annotations

import json
from ..work import ValidationError


class ImportPart:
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
