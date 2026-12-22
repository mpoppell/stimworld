"""Rules: small "when this happens, add a task" helpers for the home.

- warranty: a thing's warranty ends within N days
- task_done: a task is completed (optionally only at a place or thing, or with words in its title);
  with "copy" it adds the same task again later, which makes a repeat
- lent: a thing is lent to someone
- status: a thing's status becomes, say, To sell

Each rule adds one task per occasion: a run is remembered, so nothing is added twice."""

from __future__ import annotations

import json
import secrets
from datetime import date, timedelta
from typing import Any

from .db import NotFound
from .work import ValidationError, Work

WHEN = ("warranty", "task_done", "lent", "status")
UNITS = {"days": 1, "weeks": 7, "months": 30, "years": 365}


def _later(start: date, n: int, unit: str) -> date:
    if unit == "months":
        m = start.month - 1 + n
        y, m = start.year + m // 12, m % 12 + 1
        for d in (start.day, 30, 29, 28):
            try:
                return date(y, m, d)
            except ValueError:
                continue
    if unit == "years":
        try:
            return start.replace(year=start.year + n)
        except ValueError:
            return start.replace(year=start.year + n, day=28)
    return start + timedelta(days=n * UNITS.get(unit, 1))


class Rules:
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db
        work.rules = self

    # ----- the list -----

    def all(self) -> list[dict]:
        return list(self.db.kv_get("rules", []) or [])

    def _save(self, rules: list[dict]) -> None:
        self.db.kv_set("rules", rules)

    def _clean(self, data: dict, before: dict | None = None) -> dict:
        r = dict(before or {})
        for key in ("name", "when", "on", "days_before", "match", "task"):
            if key in data:
                r[key] = data[key]
        r["name"] = " ".join(str(r.get("name") or "").split())[:80] or "Rule"
        if r.get("when") not in WHEN:
            raise ValidationError("Choose when the rule runs")
        r["on"] = bool(r.get("on", True))
        r["days_before"] = max(0, min(int(r.get("days_before") or 30), 365))
        m = r.get("match") or {}
        r["match"] = {
            "where": int(m["where"]) if m.get("where") not in (None, "", 0) else None,
            "title": " ".join(str(m.get("title") or "").split())[:80] or None,
            "status": m.get("status") if m.get("status") in ("owned", "wishlist", "sell", "lent", "gone") else None,
        }
        t = r.get("task") or {}
        unit = t.get("unit") if t.get("unit") in UNITS else "days"
        r["task"] = {
            "copy": bool(t.get("copy")) and r["when"] == "task_done",
            "title": " ".join(str(t.get("title") or "").split())[:200] or "{thing}",
            "in": max(0, min(int(t.get("in") or 0), 1000)),
            "unit": unit,
            "stream": int(t["stream"]) if t.get("stream") not in (None, "", 0) else None,
            "importance": t.get("importance") if t.get("importance") in ("critical", "high", "normal", "low") else "normal",
        }
        return r

    def add(self, data: dict) -> dict:
        rule = self._clean(data)
        rule["id"] = secrets.token_hex(4)
        self._save([*self.all(), rule])
        return rule

    def update(self, rule_id: str, data: dict) -> dict:
        rules = self.all()
        i = next((n for n, r in enumerate(rules) if r["id"] == rule_id), None)
        if i is None:
            raise NotFound("That rule isn't there any more")
        rules[i] = {**self._clean(data, rules[i]), "id": rule_id}
        self._save(rules)
        return rules[i]

    def remove(self, rule_id: str) -> None:
        self._save([r for r in self.all() if r["id"] != rule_id])
        self.db.run("DELETE FROM rule_runs WHERE rule_id = ?", (rule_id,))

    # ----- running -----

    def _once(self, rule: dict, key: str) -> bool:
        """True the first time this rule meets this occasion."""
        cur = self.db.run("INSERT OR IGNORE INTO rule_runs (rule_id, key, created_at) VALUES (?, ?, ?)",
                          (rule["id"], key, self.work._now_iso()))
        return cur.rowcount == 1

    def _inside(self, thing_id: int | None, where: int | None) -> bool:
        if where is None:
            return True
        seen = 0
        while thing_id and seen < 30:
            if thing_id == where:
                return True
            row = self.db.one("SELECT parent_id FROM things WHERE id = ?", (thing_id,))
            thing_id = row["parent_id"] if row else None
            seen += 1
        return False

    def _add_task(self, rule: dict, words: dict, thing_id: int | None, start: date, base: dict | None = None) -> int:
        t = rule["task"]
        title = base["title"] if t["copy"] and base else t["title"]
        for k, v in words.items():
            title = title.replace("{" + k + "}", str(v or ""))
        title = " ".join(title.split()) or rule["name"]
        data: dict[str, Any] = {"title": title, "importance": t["importance"]}
        if t["copy"] and base:
            data.update(streams=self.work.stream_ids(base["id"]), description=base.get("description") or "",
                        importance=base.get("importance") or t["importance"])
        elif t["stream"]:
            data["streams"] = [t["stream"]]
        else:
            data["context"] = "home"
        item = self.work.create_item(data)
        due = _later(start, t["in"], t["unit"]).isoformat()
        extra = json.loads(self.db.one("SELECT extra FROM items WHERE id = ?", (item["id"],))["extra"] or "{}")
        extra["rule"] = rule["id"]
        self.db.run("UPDATE items SET due = ?, thing_id = ?, extra = ? WHERE id = ?",
                    (due, thing_id, json.dumps(extra), item["id"]))
        if thing_id:  # its main place, in the connections list too
            self.work.connections.add("where", ("task", item["id"]), ("thing", thing_id), main=1)
        self.work.log("rule", item["id"], {"rule": rule["name"]})
        return item["id"]

    def _thing(self, thing_id: int) -> dict | None:
        return self.db.one("SELECT * FROM things WHERE id = ?", (thing_id,))

    def _words(self, thing: dict | None, **more) -> dict:
        place = self._thing(thing["parent_id"]) if thing and thing["parent_id"] else None
        return {"thing": thing["name"] if thing else "", "place": place["name"] if place else "", **more}

    def daily(self) -> int:
        """The checks that depend on the date: warranties."""
        made = 0
        today = self.work.today()
        for rule in self.all():
            if not rule.get("on") or rule["when"] != "warranty":
                continue
            for thing in self.db.all("SELECT * FROM things WHERE status IN ('owned', 'lent')"):
                ends = json.loads(thing["details"] or "{}").get("warranty_expiry")
                try:
                    end = date.fromisoformat(str(ends)[:10]) if ends else None
                except ValueError:
                    end = None
                if not end or not (today <= end <= today + timedelta(days=rule["days_before"])):
                    continue
                if not self._inside(thing["id"], rule["match"]["where"]):
                    continue
                if self._once(rule, f"warranty:{thing['id']}:{end.isoformat()}"):
                    self._add_task(rule, self._words(thing, date=end.strftime("%-d %b %Y")), thing["id"], end, None)
                    made += 1
        return made

    def on_task_done(self, item_id: int) -> int:
        row = self.db.one("SELECT * FROM items WHERE id = ?", (item_id,))
        if not row:
            return 0
        made = 0
        for rule in self.all():
            if not rule.get("on") or rule["when"] != "task_done":
                continue
            m = rule["match"]
            if m["title"] and m["title"].lower() not in row["title"].lower():
                continue
            if m["where"] is not None and not self._inside(row["thing_id"], m["where"]):
                continue
            if not self._once(rule, f"task:{item_id}"):
                continue
            thing = self._thing(row["thing_id"]) if row["thing_id"] else None
            self._add_task(rule, self._words(thing, title=row["title"]), row["thing_id"], self.work.today(), dict(row))
            made += 1
        return made

    def on_lent(self, tie_id: int, thing_id: int, person_id: int) -> int:
        made = 0
        thing, person = self._thing(thing_id), self._thing(person_id)
        for rule in self.all():
            if not rule.get("on") or rule["when"] != "lent" or not self._inside(thing_id, rule["match"]["where"]):
                continue
            if self._once(rule, f"lent:{tie_id}"):
                self._add_task(rule, self._words(thing, person=person["name"] if person else ""), thing_id, self.work.today())
                made += 1
        return made

    def on_status(self, thing_id: int, status: str) -> int:
        made = 0
        thing = self._thing(thing_id)
        for rule in self.all():
            if not rule.get("on") or rule["when"] != "status" or rule["match"]["status"] != status:
                continue
            if not self._inside(thing_id, rule["match"]["where"]):
                continue
            if self._once(rule, f"status:{thing_id}:{status}:{self.work.today().isoformat()}"):
                self._add_task(rule, self._words(thing), thing_id, self.work.today())
                made += 1
        return made
