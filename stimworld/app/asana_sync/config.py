"""Asana settings (asana_sync)
For: the Asana settings' defaults, and cleaning and merging the rules you set for which tasks come in.
Remember: clean_config is the only way settings are saved; it drops anything it doesn't know."""

from __future__ import annotations

from datetime import datetime
from datetime import timedelta
from typing import Any
import logging
from .fields import values


log = logging.getLogger("app.asana_sync")


STATUS_KEY = "asana_status"


FULL_EVERY = timedelta(hours=1)


KEEP_COMPLETED = timedelta(days=14)  # completed tasks kept in the feed, for subtask progress


MARKERS = ("in_progress", "waiting", "watching", "ongoing")


RULE_TYPES = ("number", "enum", "multi_enum")   # fields that can decide what you work on


SORTS = ("high", "low", "first", "last", "none")  # numbers: high/low; dropdowns: first/last (Asana's option order)


MAX_RULES = 12


REF_FRESH = timedelta(minutes=15)  # someone else's task in the way: read again this often


REF_MAX = 40                       # at most this many of them read in one go


FEED_VERSION = 3  # bump when TASK_FIELDS changes, so the next read is a full one


DEFAULT_ASANA: dict[str, Any] = {
    "enabled": False,
    "workspace": None,
    # The fields that decide what you work on, in order: the first sorts, the next settles ties.
    # Each: {"field", "on", "sort", "at_least", "at_most", "bring": [values], "leave": [values], "markers": {value: marker}}
    "rules": [],
    "all_open": False,          # every open task comes in (unless a field says Never), up to the cap
    "modified_days": 14,        # in when changed in the last N days (0 = off)
    "due_days": 14,             # in when due in the next N days or overdue (0 = off)
    "tag": "stimworld",         # in when tagged with this
    "cap": 150,
    "high_at": None,            # first number field at or above which a task is High
    "critical_at": None,        # ... and Critical
    "default_stream": "projects",
    "project_streams": {},      # project gid -> stream key
    "show_fields": [],          # other custom fields shown on tasks
    "notes_fields": None,       # text fields shown as the task's notes (None: any called Notes or Next steps)
    "description": False,       # also bring in each task's own description
}


LEGACY = ("priority_field", "status_field", "include_statuses", "exclude_statuses", "min_priority", "status_markers")


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def new_rule(name: str, **kw) -> dict:
    return {"field": name, "on": True, "sort": "none", "at_least": None, "at_most": None, "bring": [], "leave": [],
            "markers": {}, **kw}


def legacy_rules(old: dict) -> list[dict]:
    """Settings from before 0.6 (one priority field, one status field) as rules."""
    rules = []
    if old.get("priority_field"):
        rules.append(new_rule(old["priority_field"], sort="high", at_least=old.get("min_priority")))
    if old.get("status_field") and old["status_field"] != old.get("priority_field"):
        rules.append(new_rule(old["status_field"], bring=list(old.get("include_statuses") or []),
                              leave=list(old.get("exclude_statuses") or []), markers=dict(old.get("status_markers") or {})))
    return rules


def merged_config(saved: dict | None) -> dict:
    saved = dict(saved or {})
    if "rules" not in saved and any(saved.get(k) for k in LEGACY):
        saved["rules"] = legacy_rules(saved)
    cfg = {k: saved.get(k, v) for k, v in DEFAULT_ASANA.items()}
    cfg["show_fields"] = list(cfg.get("show_fields") or [])
    if cfg.get("notes_fields") is not None:
        cfg["notes_fields"] = list(cfg["notes_fields"])
    cfg["project_streams"] = dict(cfg.get("project_streams") or {})
    cfg["rules"] = [_clean_rule(r) for r in (cfg.get("rules") or []) if isinstance(r, dict) and r.get("field")][:MAX_RULES]
    return cfg


def _number(value: Any) -> float | None:
    from ..work import ValidationError
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValidationError("Field limits are numbers") from None


def _names(values: Any) -> list[str]:
    out = []
    for v in values or []:
        v = str(v).strip()
        if v and v not in out:
            out.append(v)
    return out[:100]


def _clean_rule(r: dict) -> dict:
    leave = _names(r.get("leave"))
    return {
        "field": str(r["field"]).strip()[:200],
        "on": bool(r.get("on", True)),
        "sort": r.get("sort") if r.get("sort") in SORTS else "none",
        "at_least": _number(r.get("at_least")),
        "at_most": _number(r.get("at_most")),
        "bring": [v for v in _names(r.get("bring")) if v not in leave],  # leaving out wins
        "leave": leave,
        "markers": {str(k): v for k, v in (r.get("markers") or {}).items() if v in MARKERS},
    }


def clean_config(current: dict, changes: dict) -> dict:
    """Validate a change to the Asana settings."""
    from ..work import ValidationError

    cfg = merged_config(current)
    for key, value in (changes or {}).items():
        if key not in DEFAULT_ASANA:
            continue
        if key in ("enabled", "all_open", "description"):
            cfg[key] = bool(value)
        elif key in ("workspace", "default_stream"):
            cfg[key] = str(value).strip() or None if value is not None else None
        elif key == "tag":
            cfg[key] = str(value or "").strip().lstrip("#").lower() or None
        elif key == "show_fields":
            cfg[key] = _names(value)[:50]
        elif key == "notes_fields":
            cfg[key] = None if value is None else _names(value)[:10]
        elif key == "rules":
            rules, seen = [], set()
            for r in value or []:
                if not isinstance(r, dict) or not str(r.get("field") or "").strip():
                    raise ValidationError("Each field needs a name")
                r = _clean_rule(r)
                if r["field"] not in seen:
                    seen.add(r["field"])
                    rules.append(r)
            if len(rules) > MAX_RULES:
                raise ValidationError(f"Up to {MAX_RULES} fields")
            cfg[key] = rules
        elif key in ("high_at", "critical_at"):
            cfg[key] = _number(value)
        elif key in ("modified_days", "due_days"):
            n = int(value or 0)
            if not 0 <= n <= 365:
                raise ValidationError("Days must be 0 to 365")
            cfg[key] = n
        elif key == "cap":
            n = int(value or 0)
            if not 10 <= n <= 1000:
                raise ValidationError("The most tasks to bring in must be 10 to 1,000")
            cfg[key] = n
        elif key == "project_streams":
            cfg[key] = {str(k): str(v) for k, v in (value or {}).items() if v}
    return cfg
