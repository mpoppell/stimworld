"""Reading Asana tasks (asana_sync)
For: reading an Asana task's custom fields, notes and estimate, and the rules that pick, mark and sort tasks.
Remember: these only read a task; nothing here talks to Asana or the database."""

from __future__ import annotations

from datetime import date
from datetime import datetime
from datetime import timedelta
from typing import Any
import re
from ..work import due_day


ENUM_RANK = {"critical": 5, "urgent": 5, "highest": 5, "p0": 5, "high": 4, "p1": 4, "medium": 3, "normal": 3, "p2": 3,
             "low": 2, "p3": 2, "lowest": 1, "p4": 1}


def field(task: dict, name: str | None) -> dict | None:
    if not name:
        return None
    for f in task.get("custom_fields") or []:
        if f.get("name") == name:
            return f
    return None


def values(task: dict, name: str | None) -> list[str]:
    """A field's values: one for a dropdown, each chosen one for a multi-select."""
    f = field(task, name)
    if not f:
        return []
    if f.get("resource_subtype") == "multi_enum":
        if f.get("multi_enum_values") is not None:
            return [v["name"] for v in f["multi_enum_values"] if v.get("name")]
        return [v.strip() for v in (f.get("display_value") or "").split(",") if v.strip()]  # an older read
    if f.get("enum_value"):
        return [f["enum_value"]["name"]] if f["enum_value"].get("name") else []
    text = f.get("display_value")
    return [str(text)] if text not in (None, "") else []


def field_text(task: dict, name: str | None) -> str | None:
    return ", ".join(values(task, name)) or None


def score(task: dict, name: str | None) -> float | None:
    f = field(task, name)
    if not f:
        return None
    if f.get("number_value") is not None:
        return float(f["number_value"])
    text = (field_text(task, name) or "").strip().lower()
    if text in ENUM_RANK:
        return float(ENUM_RANK[text])
    try:
        return float(text)
    except ValueError:
        return None


NOTES_NAME = re.compile(r"note|next.?step", re.I)


NOTES_MAX = 4000


def notes_fields(task: dict, cfg: dict) -> list[str]:
    """The text fields shown as notes: the ones chosen, or any text field called Notes or Next steps."""
    if cfg.get("notes_fields") is not None:
        return cfg["notes_fields"]
    return [f["name"] for f in task.get("custom_fields") or []
            if f.get("name") and f.get("resource_subtype") == "text" and NOTES_NAME.search(f["name"])]


def task_notes(task: dict, cfg: dict) -> list[dict]:
    """[{"name": "Notes / Next Steps", "text": "..."}]: what the task says in its notes fields (and
    its description, when chosen), for reading in Stimworld."""
    out = []
    for name in notes_fields(task, cfg):
        f = field(task, name)
        if f is None:
            continue  # not a field on this task's projects
        text = f.get("text_value") or f.get("display_value") or ""
        out.append({"name": name, "text": str(text).strip()[:NOTES_MAX]})  # empty ones too, to fill in
    if cfg.get("description"):
        out.append({"name": "Description", "text": str(task.get("notes") or "").strip()[:NOTES_MAX]})
    return out


ESTIMATE_NAME = re.compile(r"estimat|duration|time needed", re.I)


EFFORT_NAME = re.compile(r"effort|size", re.I)


EFFORT_MINUTES = [  # words in an Effort dropdown, longest match first, to a rough length
    (re.compile(r"very\s*low|\bxs\b|tiny", re.I), 15), (re.compile(r"very\s*high|\bxl\b|huge", re.I), 180),
    (re.compile(r"\blow\b|\bs\b|small", re.I), 30), (re.compile(r"\bhigh\b|\bl\b|large", re.I), 120),
    (re.compile(r"medium|\bmed\b|\bm\b", re.I), 60),
]


def estimate(task: dict) -> tuple[int | None, str | None]:
    """How long a task should take, in minutes, and the field it came from: a number field like
    "Estimated time" (minutes, or hours when it's 12 or less), else an Effort dropdown, roughly."""
    for f in task.get("custom_fields") or []:
        if f.get("resource_subtype") == "number" and f.get("number_value") and ESTIMATE_NAME.search(f.get("name") or ""):
            n = float(f["number_value"])
            minutes = n * 60 if n <= 12 else n
            return max(5, min(int(round(minutes)), 600)), f["name"]
    for f in task.get("custom_fields") or []:
        if f.get("resource_subtype") == "enum" and (f.get("enum_value") or {}).get("name") and EFFORT_NAME.search(f.get("name") or ""):
            text = f["enum_value"]["name"]
            for pattern, minutes in EFFORT_MINUTES:
                if pattern.search(text):
                    return minutes, f["name"]
    return None, None


def _refs(items: Any) -> list[dict]:
    return [{"gid": d["gid"], "name": " ".join(str(d.get("name") or "").split())[:200], "completed": bool(d.get("completed"))}
            for d in items or [] if isinstance(d, dict) and d.get("gid")]


def option_orders(tasks: list[dict]) -> dict[str, list[str]]:
    """Each dropdown's options in Asana's order (top first). Falls back to Low…Critical words, then A–Z."""
    orders: dict[str, list[str]] = {}
    seen: dict[str, set] = {}
    for t in tasks:
        for f in t.get("custom_fields") or []:
            name = f.get("name")
            if not name or f.get("resource_subtype") not in ("enum", "multi_enum"):
                continue
            if f.get("enum_options") and name not in orders:
                orders[name] = [o["name"] for o in f["enum_options"] if o.get("name") and o.get("enabled", True) is not False]
            seen.setdefault(name, set()).update(values(t, name))
    for name, vals in seen.items():
        known = orders.setdefault(name, [])
        extra = sorted(vals - set(known), key=lambda v: (-ENUM_RANK.get(v.strip().lower(), 0), v.lower()))
        known.extend(extra)
    return orders


def _on(cfg: dict) -> list[dict]:
    return [r for r in cfg["rules"] if r["on"]]


def rule_matches(task: dict, rule: dict) -> tuple[bool, bool]:
    """(brings it in, leaves it out) for one field."""
    vals = values(task, rule["field"])
    if any(v in rule["leave"] for v in vals):
        return False, True
    if any(v in rule["bring"] for v in vals):
        return True, False
    if rule["at_least"] is not None or rule["at_most"] is not None:
        f = field(task, rule["field"])
        n = f.get("number_value") if f else None
        if n is not None and (rule["at_least"] is None or n >= rule["at_least"]) and (rule["at_most"] is None or n <= rule["at_most"]):
            return True, False
    return False, False


def reasons(task: dict, cfg: dict, today: date, now: datetime) -> list[str]:
    """Why a task is in the slice (tag, a field's name, recent, due, or all); empty when it isn't."""
    if task.get("completed"):
        return []
    why = []
    for rule in _on(cfg):
        bring, leave = rule_matches(task, rule)
        if leave:
            return []  # leaving out always wins
        if bring:
            why.append(rule["field"])
    if cfg["tag"] and any((t.get("name") or "").lower() == cfg["tag"] for t in task.get("tags") or []):
        why.insert(0, "tag")
    if cfg["modified_days"] and task.get("modified_at"):
        try:
            if datetime.fromisoformat(task["modified_at"].replace("Z", "+00:00")) >= now - timedelta(days=cfg["modified_days"]):
                why.append("recent")
        except ValueError:
            pass
    due = task.get("due_on") or task.get("due_at")
    if cfg["due_days"] and due:
        try:
            if due_day(due, now.tzinfo) <= today + timedelta(days=cfg["due_days"]):
                why.append("due")
        except ValueError:
            pass
    if cfg.get("all_open") and not why:
        why.append("all")  # nothing else brought it in
    return why


def descendants(gid: str, nested: dict[str, list[dict]], skip: set[str] | frozenset = frozenset()) -> list[dict]:
    """Your subtasks under a task, and their subtasks, at any depth: each just after its parent.
    skip: tasks that are in on their own (they, and what's under them, aren't repeated here)."""
    out: list[dict] = []
    seen = {gid}

    def walk(parent: str) -> None:
        for child in nested.get(parent, []):
            if child["gid"] in seen or child["gid"] in skip:
                continue
            seen.add(child["gid"])
            out.append(child)
            walk(child["gid"])

    walk(gid)
    return out


def marker_for(task: dict, cfg: dict) -> str | None:
    """The marker the first matching field value sets."""
    for rule in _on(cfg):
        for v in values(task, rule["field"]):
            if v in rule["markers"]:
                return rule["markers"][v]
    return None


def first_number(task: dict, cfg: dict) -> tuple[str | None, float | None]:
    """The first ticked number field and its value: shown as the score, and sets importance."""
    for rule in _on(cfg):
        f = field(task, rule["field"])
        if f and f.get("resource_subtype") == "number":
            return rule["field"], (float(f["number_value"]) if f.get("number_value") is not None else None)
    return None, None


def first_dropdown(task: dict, cfg: dict) -> str | None:
    """The first ticked dropdown's values, shown like a Status."""
    for rule in _on(cfg):
        f = field(task, rule["field"])
        if f and f.get("resource_subtype") in ("enum", "multi_enum"):
            return field_text(task, rule["field"])
    return None


def _epoch(text: str | None) -> float:
    try:
        return datetime.fromisoformat(str(text).replace("Z", "+00:00")).timestamp() if text else 0.0
    except ValueError:
        return 0.0


def sort_value(task: dict, rule: dict, orders: dict[str, list[str]]) -> float | None:
    """Smaller sorts first; None (no value) always goes last."""
    f = field(task, rule["field"])
    if not f:
        return None
    sort = rule["sort"]
    if f.get("resource_subtype") == "number" or f.get("number_value") is not None:
        n = f.get("number_value")
        if n is None:
            return None
        return -float(n) if sort in ("high", "first") else float(n)
    order = orders.get(rule["field"]) or []
    idx = [order.index(v) for v in values(task, rule["field"]) if v in order]
    if not idx:
        return None
    return float(min(idx)) if sort in ("first", "high") else -float(max(idx))


def rank_key(task: dict, cfg: dict, orders: dict[str, list[str]] | None = None) -> tuple:
    """Your fields in order (the first decides, the next settles ties), then most recently changed, then due."""
    orders = orders or {}
    key: list = []
    for rule in _on(cfg):
        if rule["sort"] == "none":
            continue
        v = sort_value(task, rule, orders)
        key.append((v is None, v if v is not None else 0.0))
    due = task.get("due_on") or (task.get("due_at") or "")[:10] or "9999"
    return (*key, -_epoch(task.get("modified_at")), due, task["gid"])
