"""Repeats (work)
For: a repeating task: checking and keeping its rule (in extra), the copy for the next date that completing it makes, and taking that copy back on undo or restore.
Remember: only tasks made in Stimworld repeat (source "local"); other apps have their own. The copy carries the rule; the done one keeps the copy's id (repeat_next) until it's reopened."""

from __future__ import annotations

from datetime import date, timedelta
import json

from ..repeat_dates import next_date
from .basics import ValidationError

UNITS = ("day", "week", "month", "year")


def clean_rule(rule) -> dict | None:
    if rule is None:
        return None
    if not isinstance(rule, dict) or rule.get("unit") not in UNITS:
        raise ValidationError("Repeat every day, week, month or year")
    every = rule.get("every", 1)
    if not isinstance(every, int) or not 1 <= every <= 366:
        raise ValidationError("Repeat every 1 to 366")
    out: dict = {"every": every, "unit": rule["unit"]}
    if rule["unit"] == "week" and rule.get("on"):
        on = rule["on"]
        if not isinstance(on, list) or not all(isinstance(d, int) and 0 <= d <= 6 for d in on):
            raise ValidationError("Pick days of the week")
        out["on"] = sorted(set(on))
    if rule["unit"] == "month" and rule.get("by") in ("date", "weekday"):
        out["by"] = rule["by"]
    if rule["unit"] in ("month", "year") and isinstance(rule.get("day"), int) and 1 <= rule["day"] <= 31:
        out["day"] = rule["day"]
    if rule.get("after_done"):
        out["after_done"] = True
    return out


class RepeatPart:
    def set_repeat(self, item_id: int, rule) -> None:
        row = self._raw(item_id)
        rule = clean_rule(rule)
        if rule and row["source"] != "local":
            raise ValidationError("Only tasks made in Stimworld repeat here; this one's app has its own")
        extra = json.loads(row["extra"] or "{}")
        if rule:
            extra["repeat"] = rule
        else:
            extra.pop("repeat", None)
        self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), item_id))

    def _repeat_after_complete(self, item_id: int) -> None:
        """Make the copy for the next date, and remember it on the done one."""
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        rule = extra.get("repeat")
        if not rule or row["source"] != "local":
            return
        today = self.today()
        due = row["due"] or ""
        base = date.fromisoformat(row["planned_day"] or due[:10] or today.isoformat())
        nxt = next_date(rule, base, today)
        shift = nxt - base
        copy = self.create_item({
            "title": row["title"], "description": row["description"], "importance": row["importance"],
            "streams": self.stream_ids(item_id), "primary_stream": row["primary_stream_id"], "estimate": row.get("estimate"),
            "planned_day": nxt.isoformat() if row["planned_day"] or not due else None,
        })
        new_due = (date.fromisoformat(due[:10]) + shift).isoformat() + due[10:] if due else None
        self.db.run("UPDATE items SET due = ?, extra = ? WHERE id = ?", (new_due, json.dumps({**json.loads(self._raw(copy["id"])["extra"] or "{}"), "repeat": rule,
                                                         **({"checklist": [{**s, "done": False} for s in extra["checklist"]]} if extra.get("checklist") else {}),
                                                         **({"fields": extra["fields"]} if extra.get("fields") else {})}), copy["id"]))
        self.db.run("INSERT INTO assigned (user_id, end_kind, end_id) SELECT user_id, end_kind, ? FROM assigned WHERE end_kind = 'task' AND end_id = ?",
                    (copy["id"], item_id))
        extra["repeat_next"] = copy["id"]
        self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), item_id))
        self.log("repeated", copy["id"], {"from": item_id})

    def _take_back_copy(self, row: dict) -> None:
        """The done one is open again: its copy goes, unless it has been changed since it was made."""
        nxt = json.loads(row["extra"] or "{}").get("repeat_next")
        copy = nxt and self.db.one("SELECT id, status, created_at, updated_at FROM items WHERE id = ?", (nxt,))
        if copy and copy["status"] == "open" and copy["updated_at"] == copy["created_at"]:
            for table, column in (("item_streams", "item_id"), ("activity", "item_id")):
                self.db.run(f"DELETE FROM {table} WHERE {column} = ?", (nxt,))
            self.db.run("DELETE FROM assigned WHERE end_kind = 'task' AND end_id = ?", (nxt,))
            self.db.run("DELETE FROM items WHERE id = ?", (nxt,))
