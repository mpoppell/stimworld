"""Asana: a slice of your assigned tasks, not all of them.

Two layers:

1. The feed: a local copy of every task assigned to you (asana_tasks). Read in full every hour,
   and in between only what changed (modified_since), so thousands of tasks cost little.
2. The slice: rules choose which of those become Stimworld tasks. A task is in when it's open,
   its Status isn't excluded, and at least one of these holds: its Status is one you include,
   its priority score is at least your minimum, it changed in the last N days, it's due in the
   next N days (or overdue), or it has your tag (stimworld). The slice is ordered by priority
   score, then most recently changed, and capped so a wrong rule can't flood your lists.

Subtasks: a subtask whose parent is in the slice is listed inside its parent ("3 of 7 done")
rather than as a task of its own, and so are its own subtasks, at any depth. One whose parent
isn't in the slice becomes a task called "Parent › Subtask".

What comes back to Asana: completing or restoring a task, and ticking subtasks in a task's sheet.
Deleting or archiving a task here only hides it here.

Nothing is imported until you've previewed the slice and turned it on.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable

from .asana import AsanaClient, AsanaError
from .db import Database
from .work import Work, due_day

log = logging.getLogger(__name__)
STATUS_KEY = "asana_status"
FULL_EVERY = timedelta(hours=1)
KEEP_COMPLETED = timedelta(days=14)  # completed tasks kept in the feed, for subtask progress
MARKERS = ("in_progress", "waiting", "watching", "ongoing")
ENUM_RANK = {"critical": 5, "urgent": 5, "highest": 5, "p0": 5, "high": 4, "p1": 4, "medium": 3, "normal": 3, "p2": 3,
             "low": 2, "p3": 2, "lowest": 1, "p4": 1}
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
    from .work import ValidationError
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
    from .work import ValidationError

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


class AsanaSync:
    def __init__(self, db: Database, work: Work, clock: Callable[[], datetime], client: AsanaClient | None = None) -> None:
        self.db = db
        self.work = work
        self.clock = clock
        self.client = client
        self.token_source: str | None = None  # app (pasted in Stimworld), config (Home Assistant) or test
        self._lock = asyncio.Lock()

    async def connect(self, client: AsanaClient | None, source: str | None) -> None:
        """Use a new client (or none). The feed is kept: it's only your own tasks' metadata."""
        old = self.client
        self.client, self.token_source = client, source
        if old and old is not client:
            await old.close()

    # ----- settings and status -----

    def config(self) -> dict:
        return merged_config(self.work.settings().get("asana"))

    def status(self) -> dict:
        st = {"configured": bool(self.client), "token_source": self.token_source, "enabled": self.config()["enabled"],
              **(self.db.kv_get(STATUS_KEY, {}) or {})}
        st["cached"] = self.db.one("SELECT COUNT(*) AS n FROM asana_tasks WHERE completed = 0")["n"]
        return st

    def _set_status(self, **fields) -> None:
        st = self.db.kv_get(STATUS_KEY, {}) or {}
        st.update(fields)
        self.db.kv_set(STATUS_KEY, st)

    # ----- reading Asana into the feed -----

    async def refresh(self, full: bool | None = None) -> bool:
        """Update the feed from Asana, send waiting changes, and apply the slice. True if items changed."""
        if not self.client:
            return False
        async with self._lock:
            now = self.clock().astimezone(timezone.utc)
            st = self.db.kv_get(STATUS_KEY, {}) or {}
            try:
                pushed = await self._push()
                ws = self.config()["workspace"] or st.get("workspace")
                if not ws or not st.get("user"):
                    me = await self.client.me()
                    spaces = me.get("workspaces") or []
                    if not spaces:
                        raise AsanaError("Your Asana account has no workspaces.")
                    ws = ws or spaces[0]["gid"]
                    self._set_status(user=me.get("name"), workspaces=[{"gid": w["gid"], "name": w["name"]} for w in spaces],
                                     workspace=ws)
                last_full = st.get("last_full")
                desc = self.config()["description"]
                version = f"{FEED_VERSION}{'+description' if desc else ''}"  # what each read asks for
                due_full = full if full is not None else (
                    not last_full or now - datetime.fromisoformat(last_full) >= FULL_EVERY or st.get("workspace") != ws
                    or st.get("feed_version") != version)
                started = _iso(now)
                if due_full:
                    tasks = await self.client.my_tasks(ws, _iso(now - KEEP_COMPLETED), description=desc)
                    self._store(tasks, replace=True)
                    self._set_status(last_full=started, last_sync=started, workspace=ws, feed_version=version)
                else:
                    since = st.get("last_sync") or started
                    tasks = await self.client.my_tasks(ws, since, since, description=desc)
                    self._store(tasks, replace=False)
                    self._set_status(last_sync=started)
            except AsanaError as err:
                log.warning("Asana: %s", err)
                self._set_status(ok=False, error=str(err), at=_iso(self.clock()))
                return False
            try:
                await self._read_refs()
            except AsanaError as err:
                log.warning("Asana: reading tasks in the way: %s", err)
            self._set_status(ok=True, error=None, at=_iso(self.clock()))
            return self.apply() or pushed

    # ----- other people's tasks in the way -----

    def _ref_gids(self) -> set[str]:
        """Tasks your open tasks depend on, or that depend on them, that aren't yours."""
        mine = {r["gid"] for r in self.db.all("SELECT gid FROM asana_tasks")}
        want = set()
        for t in self.feed():
            if t.get("completed"):
                continue
            for d in (t.get("dependencies") or []) + (t.get("dependents") or []):
                if d.get("gid") and d["gid"] not in mine:
                    want.add(d["gid"])
        return want

    async def _read_refs(self) -> None:
        """Read them from Asana: who has it, when it's due, its status and notes. New ones first, then
        the stalest, a few at a time."""
        want = self._ref_gids()
        now = self.clock()
        with self.db.tx():
            for r in self.db.all("SELECT gid FROM asana_refs"):
                if r["gid"] not in want:
                    self.db.run("DELETE FROM asana_refs WHERE gid = ?", (r["gid"],))
        have = {r["gid"]: r["fetched_at"] for r in self.db.all("SELECT gid, fetched_at FROM asana_refs")}
        due = sorted((g for g in want if g not in have or now - datetime.fromisoformat(have[g]) >= REF_FRESH),
                     key=lambda g: have.get(g, ""))[:REF_MAX]
        for gid in due:
            try:
                task = await self.client.task(gid, ",assignee.name,notes")
            except AsanaError as err:
                if "403" not in str(err) and "404" not in str(err):
                    raise
                task = {"gid": gid, "unavailable": True}  # deleted, or not shared with you
            self.db.run("INSERT INTO asana_refs (gid, data, fetched_at) VALUES (?, ?, ?) ON CONFLICT(gid) DO UPDATE "
                        "SET data = excluded.data, fetched_at = excluded.fetched_at", (gid, json.dumps(task), _iso(now)))

    def _refs_map(self) -> dict[str, dict]:
        return {r["gid"]: json.loads(r["data"]) for r in self.db.all("SELECT gid, data FROM asana_refs")}

    def _ref_info(self, d: dict, cfg: dict, refs: dict, ids: dict) -> dict:
        """What to show about a task in the way: here if it's yours and in Stimworld, else what Asana says."""
        info = {"gid": d["gid"], "name": " ".join(str(d.get("name") or "").split())[:200], "completed": bool(d.get("completed")),
                "here": ids.get(d["gid"]), "link": f"https://app.asana.com/0/0/{d['gid']}"}
        t = refs.get(d["gid"])
        if t and not t.get("unavailable"):
            proj = next(((m.get("project") or {}).get("name") for m in t.get("memberships") or [] if (m.get("project") or {}).get("name")), None)
            info.update(name=" ".join(str(t.get("name") or info["name"]).split())[:200], completed=bool(t.get("completed")),
                        assignee=(t.get("assignee") or {}).get("name"), due=t.get("due_at") or t.get("due_on"),
                        status=first_dropdown(t, cfg), project=proj, parent=(t.get("parent") or {}).get("name"),
                        notes=[n for n in task_notes(t, cfg) if n["text"] and n["name"] != "Description"],
                        modified_at=t.get("modified_at"), link=t.get("permalink_url") or info["link"])
        elif t:
            info["unavailable"] = True
        return info

    def _store(self, tasks: list[dict], replace: bool) -> None:
        now = _iso(self.clock())
        with self.db.tx():
            if replace:
                self.db.run("DELETE FROM asana_tasks")
            for t in tasks:
                self.db.run(
                    "INSERT INTO asana_tasks (gid, data, modified_at, completed, parent_gid, seen_at) VALUES (?, ?, ?, ?, ?, ?) "
                    "ON CONFLICT(gid) DO UPDATE SET data = excluded.data, modified_at = excluded.modified_at, "
                    "completed = excluded.completed, parent_gid = excluded.parent_gid, seen_at = excluded.seen_at",
                    (t["gid"], json.dumps(t), t.get("modified_at"), 1 if t.get("completed") else 0,
                     (t.get("parent") or {}).get("gid"), now))

    def feed(self) -> list[dict]:
        return [json.loads(r["data"]) for r in self.db.all("SELECT data FROM asana_tasks")]

    # ----- the slice -----

    def select(self, cfg: dict, tasks: list[dict] | None = None) -> dict:
        """Which tasks are in, which subtasks nest under them, and what the cap left out."""
        tasks = self.feed() if tasks is None else tasks
        now = self.clock()
        today = now.date()
        by_gid = {t["gid"]: t for t in tasks}
        candidates = {t["gid"]: (t, reasons(t, cfg, today, now)) for t in tasks}
        candidates = {g: (t, why) for g, (t, why) in candidates.items() if why}
        nested: dict[str, list[dict]] = {}
        top = []
        for gid, (t, why) in candidates.items():
            parent = (t.get("parent") or {}).get("gid")
            if parent and parent in candidates:
                continue  # listed inside its parent
            top.append(t)
        orders = option_orders(tasks)
        top.sort(key=lambda t: rank_key(t, cfg, orders))
        chosen, over = top[:cfg["cap"]], top[cfg["cap"]:]
        rank = {t["gid"]: float(len(chosen) - i) for i, t in enumerate(chosen)}  # for ordering here: higher first
        for t in tasks:  # subtasks assigned to you, open or done lately, under chosen parents
            parent = (t.get("parent") or {}).get("gid")
            if parent:
                nested.setdefault(parent, []).append(t)
        # your own open tasks that a chosen one depends on (or that depend on it) come in too, just
        # under it, past the limit: what's in the way is part of the work
        why = {g: w for g, (_, w) in candidates.items()}
        picked = {t["gid"] for t in chosen}
        for t in list(chosen):
            for d in (t.get("dependencies") or []) + (t.get("dependents") or []):
                o = by_gid.get(d.get("gid") or "")
                if not o or o["gid"] in picked or o.get("completed"):
                    continue
                if (o.get("parent") or {}).get("gid") in picked:
                    continue  # comes in as a subtask already
                picked.add(o["gid"])
                chosen.append(o)
                rank[o["gid"]] = rank[t["gid"]] - 0.5
                why[o["gid"]] = why.get(o["gid"]) or ["dependency"]
        over = [t for t in over if t["gid"] not in picked]
        return {"chosen": chosen, "over": over, "nested": nested, "reasons": why,
                "by_gid": by_gid, "orders": orders, "rank": rank}

    def preview(self, draft: dict | None = None) -> dict:
        """Counts for Settings: what a slice would bring in, and the fields there are to pick from."""
        cfg = clean_config(self.work.settings().get("asana") or {}, draft or {}) if draft else self.config()
        tasks = self.feed()
        open_tasks = [t for t in tasks if not t.get("completed")]
        sel = self.select(cfg, tasks)
        chosen = sel["chosen"]

        def project_of(t: dict) -> tuple[str, str]:
            for m in t.get("memberships") or []:
                p = m.get("project") or {}
                if p.get("gid"):
                    return p["gid"], p.get("name") or "Untitled project"
            return "", "No project"

        projects = Counter(project_of(t) for t in chosen)
        all_projects = Counter(project_of(t) for t in open_tasks)
        why = Counter(r for t in chosen for r in sel["reasons"].get(t["gid"], []))
        fields = self.fields(open_tasks, sel["orders"])
        # per field value: how many open tasks have it, and how many of those would come in
        chosen_ids = {t["gid"] for t in chosen}
        for f in fields:
            if f["type"] in ("enum", "multi_enum"):
                inside = Counter(v for t in open_tasks if t["gid"] in chosen_ids for v in values(t, f["name"]))
                for v in f["values"]:
                    v["in"] = inside.get(v["name"], 0)
        shown = [r["field"] for r in _on(cfg)][:3]
        return {
            "config": cfg,
            "suggest": self.suggest(open_tasks, fields),
            "open": len(open_tasks),
            "in_slice": len(chosen) + len(sel["over"]),
            "bringing": len(chosen),
            "over_cap": len(sel["over"]),
            "subtasks_inside": sum(len(descendants(t["gid"], sel["nested"])) for t in chosen),
            "by_reason": dict(why),
            "projects": [{"gid": g, "name": n, "count": projects.get((g, n), 0), "open": c}
                         for (g, n), c in all_projects.most_common()],
            "fields": fields,
            "sample": [{"title": self._title(t, sel), "project": project_of(t)[1], "modified": t.get("modified_at"),
                        "fields": [[n, field_text(t, n)] for n in shown if field_text(t, n)],
                        "why": sel["reasons"].get(t["gid"], [])} for t in chosen[:12]],
        }

    def suggest(self, open_tasks: list[dict], fields: list[dict] | None = None) -> dict:
        """Sensible first fields, worked out from your own fields and values."""
        import re
        fields = fields if fields is not None else self.fields(open_tasks)
        numbers = [f for f in fields if f["type"] == "number" and f["used"]]
        enums = [f for f in fields if f["type"] in ("enum", "multi_enum") and f["used"]]
        prio = next((f for f in numbers if re.search(r"priority|score|rank|rice", f["name"], re.I)), None) \
            or next((f for f in enums if re.search(r"priority|urgency", f["name"], re.I)), None)
        status = next((f for f in enums if re.search(r"^status|status|stage|state|progress", f["name"], re.I)), None)
        rules = []
        if prio and prio["type"] == "number":
            scores = sorted(s for s in (score(t, prio["name"]) for t in open_tasks) if s is not None)
            q = scores[int(len(scores) * 0.75)] if len(scores) >= 4 else None  # the top quarter of your scores
            rules.append(new_rule(prio["name"], sort="high", at_least=None if q is None else (round(q) if q >= 10 else round(q, 1))))
        elif prio:
            rules.append(new_rule(prio["name"], sort="first"))
        if status:
            names = [v["name"] for v in status["values"]]
            bring = [n for n in names if re.search(
                r"progress|doing|block|review|active|current|wip|this week|today|urgent|waiting", n, re.I)]
            leave = [n for n in names if re.search(
                r"hold|backlog|someday|later|done|complete|closed|cancel|park|icebox|archive|won.?t", n, re.I) and n not in bring]
            markers = {}
            for n in names:
                for pattern, marker in ((r"block|wait|stuck|depend", "waiting"), (r"progress|doing|wip|active|current", "in_progress"),
                                        (r"review|watch|qa|test", "watching")):
                    if re.search(pattern, n, re.I):
                        markers[n] = marker
                        break
            rules.append(new_rule(status["name"], bring=bring, leave=leave, markers=markers))
        return {"rules": rules}

    @staticmethod
    def fields(tasks: list[dict], orders: dict[str, list[str]] | None = None) -> list[dict]:
        """Custom fields on your open tasks: how many use each, numbers' range, and dropdown values
        in Asana's order (each multi-select value on its own)."""
        orders = orders if orders is not None else option_orders(tasks)
        info: dict[str, dict] = {}
        for t in tasks:
            for f in t.get("custom_fields") or []:
                name = f.get("name")
                if not name:
                    continue
                entry = info.setdefault(name, {"name": name, "type": f.get("resource_subtype") or "text", "used": 0,
                                               "values": Counter(), "min": None, "max": None})
                if f.get("number_value") is not None:
                    n = float(f["number_value"])
                    entry["used"] += 1
                    entry["min"] = n if entry["min"] is None else min(entry["min"], n)
                    entry["max"] = n if entry["max"] is None else max(entry["max"], n)
                    continue
                vals = values(t, name)
                if vals:
                    entry["used"] += 1
                    if entry["type"] in ("enum", "multi_enum"):
                        entry["values"].update(vals)
        out = []
        for e in sorted(info.values(), key=lambda e: -e["used"]):
            counts = e["values"]
            order = orders.get(e["name"]) or [n for n, _ in counts.most_common()]
            vals = [{"name": n, "count": counts.get(n, 0)} for n in order][:40]
            out.append({**e, "values": vals, "can_decide": e["type"] in RULE_TYPES})
        return out

    @staticmethod
    def _title(t: dict, sel: dict, with_parent: bool = False) -> str:
        parent = t.get("parent") or {}
        name = " ".join((t.get("name") or "").split())[:300] or "(untitled)"
        if parent.get("gid") and not with_parent:  # a subtask on its own: say what it's part of
            return f"{(parent.get('name') or '').strip()[:120]} › {name}"[:300]
        return name

    # ----- applying the slice to items -----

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
        from .links import LinkError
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
        have = {(r["kind"], r["item_id"], r["target_id"]): r["id"]
                for r in self.db.all("SELECT * FROM links WHERE origin = 'asana'")}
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

    def _upsert(self, t: dict, cfg: dict, sel: dict, now: str, baseline: bool, parent: dict | None = None,
                rank: float | None = None) -> bool:
        """Add or update the item for one task. parent: the chosen task this is a subtask of (it
        comes in with it, in its stream)."""
        gid = t["gid"]
        title = self._title(t, sel, with_parent=parent is not None)
        score_field, s = first_number(t, cfg)
        status = first_dropdown(t, cfg)
        marker = marker_for(t, cfg)
        rank = sel["rank"].get(gid) if parent is None else rank
        projects = [(m.get("project") or {}).get("name") for m in (parent or t).get("memberships") or []
                    if (m.get("project") or {}).get("name")]
        meta = {"status": status, "score": s, "score_field": score_field, "projects": projects,
                "fields": {n: field_text(t, n) for n in cfg["show_fields"] if field_text(t, n)},
                "notes": task_notes(t, cfg),
                "estimate": estimate(t)[0], "estimate_from": estimate(t)[1],
                "depends_on": [self._ref_info(d, cfg, self._refs, self._ids) for d in _refs(t.get("dependencies"))],
                "needed_for": [self._ref_info(d, cfg, self._refs, self._ids) for d in _refs(t.get("dependents"))],
                "why": sel["reasons"].get(gid, []) or (["subtask"] if parent else [])}
        due = t.get("due_at") or t.get("due_on")
        importance = self._importance(s, cfg)
        key = f"asana:task:{gid}"
        row = self.work.item_by_key(key)
        if row is None:
            stream = self._stream(parent or t, cfg)
            cur = self.db.run(
                "INSERT INTO items (key, source, source_id, kind, title, link, importance, primary_stream_id, due, "
                "in_progress, waiting, watching, ongoing, created_at, updated_at, source_title, source_status, source_due, "
                "source_seen_at, source_rank, source_updated_at, extra) "
                "VALUES (?, 'asana', ?, 'task', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (key, gid, title, t.get("permalink_url"), importance, stream["id"] if stream else None, due,
                 int(marker == "in_progress"), int(marker == "waiting"), int(marker == "watching"), int(marker == "ongoing"),
                 now, now, title, "open", due, now, rank, t.get("modified_at"),
                 json.dumps({**meta, "auto_importance": importance, "marker": marker})))
            if stream:
                self.db.run("INSERT INTO item_streams (item_id, stream_id) VALUES (?, ?)", (cur.lastrowid, stream["id"]))
            self.work.log("baseline" if baseline else "appeared", cur.lastrowid, {"source": "asana"})
            if t.get("completed"):  # a subtask already done: here as done, for its parent's progress
                self.db.run("UPDATE items SET status = 'done', completed_at = ?, completed_by = 'source', in_progress = 0, "
                            "waiting = 0, watching = 0, ongoing = 0 WHERE id = ?",
                            (t.get("completed_at") or now, cur.lastrowid))
            return True
        extra = json.loads(row["extra"] or "{}")
        if extra.get("deleted") or row["status"] == "archived":
            return False  # hidden here on purpose
        if extra.get("push"):
            return False  # our change is on its way
        changes: dict[str, Any] = {}
        if title != row["source_title"] and row["title"] == row["source_title"]:
            changes["title"] = title  # follows Asana unless you renamed it here
        if due != row["source_due"] and row["due"] == row["source_due"]:
            changes["due"] = due
        if row["importance"] == extra.get("auto_importance", "normal") and importance != row["importance"]:
            changes["importance"] = importance  # follows the score unless you set it here
        # A field change in Asana sets the marker it maps to (and clears the one it set before).
        if marker != extra.get("marker"):
            old_marker = extra.get("marker")
            if old_marker in MARKERS:
                changes[old_marker] = 0
            if marker in MARKERS:
                changes[marker] = 1
            extra["marker"] = marker
        if row["status"] == "gone":
            changes["status"] = "open"
        if t.get("completed"):
            for m in MARKERS:
                changes.pop(m, None)  # done: no markers
        reopened = row["status"] == "done" and row["completed_by"] == "source" and not t.get("completed")
        if reopened:
            changes.update({"status": "open", "completed_at": None, "completed_by": None})
        if row["status"] == "open" and t.get("completed"):
            self._done_in_asana(row["id"], now)  # a subtask ticked off in Asana
            row = {**row, "status": "done"}
        new_extra = {**extra, **meta, "auto_importance": importance, "marker": marker}
        moved = bool(changes)
        changes.update({"source_rank": rank, "source_updated_at": t.get("modified_at"), "source_title": title,
                        "source_due": due, "source_seen_at": now, "link": t.get("permalink_url") or row["link"],
                        "extra": json.dumps(new_extra)})
        sets = ", ".join(f"{k} = :{k}" for k in changes)
        self.db.run(f"UPDATE items SET {sets}{', updated_at = :now' if moved else ''} WHERE id = :id",
                    {**changes, "now": now, "id": row["id"]})
        if reopened:
            self.work.links.after_reopen(row["id"])
        if row["status"] == "gone":
            self.work.log("back", row["id"], {"source": "asana"})
        elif moved:
            self.work.log("source_changed", row["id"], {"fields": sorted(k for k in changes if k in ("title", "due", "importance"))})
        return moved or new_extra != extra

    # ----- writing back -----

    async def _push(self) -> bool:
        rows = self.db.all("SELECT * FROM items WHERE source = 'asana' AND json_extract(extra, '$.push') IS NOT NULL")
        sent = False
        for row in rows:
            extra = json.loads(row["extra"] or "{}")
            if row["status"] in ("done", "open"):
                done = row["status"] == "done"
                task = await self.client.set_completed(row["source_id"], done)
                self._store([task], replace=False)
            extra.pop("push", None)
            self.db.run("UPDATE items SET extra = ? WHERE id = ?", (json.dumps(extra), row["id"]))
            sent = True
        return sent

    async def push_soon(self) -> bool:
        """Send waiting changes now, without reading the whole feed."""
        if not self.client:
            return False
        async with self._lock:
            try:
                return await self._push()
            except AsanaError as err:
                self._set_status(ok=False, error=str(err), at=_iso(self.clock()))
                return False

    # ----- connections and notes, sent to Asana -----

    def _gid(self, item_id: int) -> str | None:
        row = self.db.one("SELECT source, source_id FROM items WHERE id = ?", (int(item_id),))
        return row["source_id"] if row and row["source"] == "asana" and row["source_id"] else None

    async def _reread(self, *gids: str) -> None:
        """Read tasks again after changing them, so the next apply sees Asana as it now is."""
        tasks = [await self.client.task(g) for g in dict.fromkeys(g for g in gids if g)]
        self._store(tasks, replace=False)

    async def mirror_link(self, kind: str, item_id: int, target_id: int, adding: bool) -> bool:
        """Make (or undo) a subtask or dependency in Asana too, when both tasks are from Asana.
        A task of yours made a subtask of an Asana task goes to Asana as a new subtask first.
        True if Asana now has it (the connection here then follows Asana)."""
        if not self.client or kind not in ("subtask", "dependency"):
            return False
        a, b = self._gid(item_id), self._gid(target_id)
        async with self._lock:
            if kind == "subtask" and b and not a and adding:
                a = await self._send_new_subtask(item_id, b)
                if not a:
                    return False
            if not a or not b:
                return False
            if kind == "dependency":
                if adding:
                    await self.client.add_dependency(a, b)
                else:
                    await self.client.remove_dependency(a, b)
                await self._reread(a, b)
            else:
                task = await self.client.set_parent(a, b if adding else None)
                self._store([task], replace=False)
            self.apply()
        return True

    async def _send_new_subtask(self, item_id: int, parent: str) -> str | None:
        """A task made here becomes a subtask in Asana (assigned to you), and from then on is that task."""
        row = self.db.one("SELECT * FROM items WHERE id = ?", (int(item_id),))
        if not row or row["source"] != "local" or row["status"] != "open":
            return None
        due = due_day(row["due"], self.work.tz).isoformat() if row["due"] else None
        task = await self.client.add_subtask(parent, row["title"], row["description"] or "", due)
        self._store([task], replace=False)
        now = _iso(self.clock())
        self.db.run("UPDATE items SET key = ?, source = 'asana', source_id = ?, source_title = ?, source_status = 'open', "
                    "source_due = ?, source_seen_at = ?, link = ?, updated_at = ? WHERE id = ?",
                    (f"asana:task:{task['gid']}", task["gid"], row["title"], task.get("due_at") or task.get("due_on"), now,
                     task.get("permalink_url"), now, row["id"]))
        self.work.log("sent", row["id"], {"to": "asana"})
        return task["gid"]

    async def set_notes(self, item_id: int, name: str, text: str) -> None:
        """Change a notes field (or the description) in Asana."""
        if not self.client:
            raise AsanaError("Asana isn't connected")
        gid = self._gid(item_id)
        if not gid:
            raise AsanaError("That task isn't from Asana")
        text = str(text or "")[:NOTES_MAX]
        if name == "Description":
            data = {"notes": text}
        else:
            stored = self.db.one("SELECT data FROM asana_tasks WHERE gid = ?", (gid,))
            f = field(json.loads(stored["data"]), name) if stored else None
            if not f or not f.get("gid"):
                raise AsanaError(f"That task has no {name} field in Asana")
            data = {"custom_fields": {f["gid"]: text}}
        async with self._lock:
            task = await self.client.update(gid, data)
            self._store([task], replace=False)
            self.apply()

    async def set_title(self, item_id: int, title: str) -> None:
        """Rename the task in Asana (Sync to Asana). A subtask shown on its own as "Parent › Name"
        keeps the parent part here: only the name goes. Afterwards the title here follows Asana again."""
        if not self.client:
            raise AsanaError("Asana isn't connected")
        gid = self._gid(item_id)
        if not gid:
            raise AsanaError("That task isn't from Asana")
        stored = self.db.one("SELECT data FROM asana_tasks WHERE gid = ?", (gid,))
        parent = ((json.loads(stored["data"]) if stored else {}).get("parent") or {}).get("name") or ""
        name = " ".join(str(title or "").split())
        prefix = f"{parent.strip()[:120]} ›"
        if parent and (name == prefix or name.startswith(prefix + " ")):
            name = name[len(prefix):].strip()
        if not name:
            raise AsanaError("Give the task a name")
        async with self._lock:
            task = await self.client.update(gid, {"name": name[:1024]})
            row = self.db.one("SELECT source_title FROM items WHERE id = ?", (item_id,))
            if row and row["source_title"]:  # no longer "renamed here": the new Asana name comes in
                self.db.run("UPDATE items SET title = ? WHERE id = ?", (row["source_title"], item_id))
            self._store([task], replace=False)
            self.apply()

    async def set_subtask(self, gid: str, completed: bool) -> None:
        if not self.client:
            raise AsanaError("Asana isn't connected")
        async with self._lock:
            task = await self.client.set_completed(gid, completed)
            self._store([task], replace=False)
            self.apply()
