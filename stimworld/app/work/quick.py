"""Quick add (work)
For: reading a typed line into a task, and day plans.
Remember: parse_quick only reads; quick_add is what makes the task."""

from __future__ import annotations

from datetime import timedelta
from .basics import WEEKDAYS, _date, _hhmm


class QuickPart:
    def parse_quick(self, text: str, context: str | None = None) -> dict:
        """'Buy filters #shopping !high tomorrow' -> title, streams, importance and planned day.

        #name picks a stream (several allowed). ! is high, !! critical, !low low.
        A day word at the end plans it: today, tomorrow, or a weekday.
        """
        text = str(text or "")
        parent = None
        if " > " in text:  # "Sign the contract > Solar install": a subtask of that task
            text, parent = text.rsplit(" > ", 1)
            parent = " ".join(parent.split()) or None
        words = text.split()
        streams: list[str] = []
        importance = None
        keep: list[str] = []
        for w in words:
            low = w.lower()
            if low.startswith("#") and len(low) > 1:
                row = self.find_stream(low[1:])
                if row:
                    streams.append(row["key"])
                    continue
            if low in ("!", "!high"):
                importance = "high"
                continue
            if low in ("!!", "!!!", "!critical"):
                importance = "critical"
                continue
            if low in ("!low", "!normal"):
                importance = low[1:]
                continue
            keep.append(w)
        planned = None
        today = self.today()
        if keep:
            last = keep[-1].lower().rstrip(".,")
            if last == "today":
                planned = today
            elif last in ("tomorrow", "tmr", "tmrw"):
                planned = today + timedelta(days=1)
            elif last in WEEKDAYS:
                ahead = (WEEKDAYS[last] - today.weekday()) % 7 or 7
                planned = today + timedelta(days=ahead)
            if planned:
                keep.pop()
                if keep and keep[-1].lower() in ("on", "by"):
                    keep.pop()
        match = self.find_parent(parent) if parent else None
        return {"title": " ".join(keep), "streams": streams, "importance": importance,
                "planned_day": planned.isoformat() if planned else None,
                "context": context if context in ("home", "work") else None,
                "parent": {"title": match["title"] if match else parent, "id": match["id"] if match else None,
                           "new": not match} if parent else None}

    def find_parent(self, name: str) -> dict | None:
        """The open task a quick add's "> Name" means: the same title, else one starting with it, else containing it."""
        want = " ".join(str(name or "").split()).lower()
        if not want:
            return None
        rows = self.db.all("SELECT id, title FROM items WHERE status = 'open' ORDER BY updated_at DESC")
        for test in (lambda t: t == want, lambda t: t.startswith(want), lambda t: want in t):
            for r in rows:
                if test(r["title"].lower()):
                    return r
        return None

    def set_plan(self, day: str, slots: list[dict]) -> int:
        """Times for several tasks on one day at once ("Fill the gaps", "Clear the plan"):
        [{"item": 12, "time": "10:30"}, {"item": 13, "time": null}]."""
        day = _date(day, "Day") or self.today().isoformat()
        changed = 0
        with self.db.tx():
            for slot in slots[:100]:
                item_id = int(slot["item"])
                row = self._raw(item_id)
                time_ = _hhmm(slot.get("time"))
                if row["status"] != "open":
                    continue
                if time_ is None and row["planned_time"] is None:
                    continue
                if time_ == row["planned_time"] and row["planned_day"] == day:
                    continue
                self.db.run("UPDATE items SET planned_day = ?, planned_week = NULL, planned_time = ?, updated_at = ? WHERE id = ?",
                            (day if time_ else row["planned_day"], time_, self._now_iso(), item_id))
                changed += 1
        return changed

    def quick_add(self, text: str, context: str | None = None, extra: dict | None = None) -> dict:
        parsed = self.parse_quick(text, context)
        parent = parsed.pop("parent", None)
        data = {k: v for k, v in parsed.items() if v}
        for key, value in (extra or {}).items():
            if value not in (None, "", []) and not data.get(key):
                data[key] = value
        if parent and parent["new"]:
            # no task by that name yet: start the bigger task too, in the same streams
            parent["id"] = self.create_item({"title": parent["title"], "streams": data.get("streams"),
                                             "context": data.get("context")})["id"]
        item = self.create_item(data)
        if parent:
            self.links.add("subtask", item["id"], parent["id"])
            item = self.item(item["id"])
        return item
