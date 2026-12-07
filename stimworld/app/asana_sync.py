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
rather than as a task of its own. One whose parent isn't in the slice becomes a task called
"Parent › Subtask".

What comes back to Asana: completing or restoring a task, and ticking subtasks in a task's sheet.
Deleting or archiving a task here only hides it here.

Nothing is imported until you've previewed the slice and turned it on.
"""

from __future__ import annotations

import asyncio
import json
import logging
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable

from .asana import AsanaClient, AsanaError
from .db import Database
from .work import Work

log = logging.getLogger(__name__)
STATUS_KEY = "asana_status"
FULL_EVERY = timedelta(hours=1)
KEEP_COMPLETED = timedelta(days=14)  # completed tasks kept in the feed, for subtask progress
MARKERS = ("in_progress", "waiting", "watching", "ongoing")
ENUM_RANK = {"critical": 5, "urgent": 5, "highest": 5, "p0": 5, "high": 4, "p1": 4, "medium": 3, "normal": 3, "p2": 3,
             "low": 2, "p3": 2, "lowest": 1, "p4": 1}

DEFAULT_ASANA: dict[str, Any] = {
    "enabled": False,
    "workspace": None,
    "priority_field": None,     # a number (score) or a dropdown field
    "status_field": None,       # a dropdown field
    "include_statuses": [],     # in, whatever else
    "exclude_statuses": [],     # out, whatever else
    "min_priority": None,       # in when the score is at least this
    "modified_days": 14,        # in when changed in the last N days (0 = off)
    "due_days": 14,             # in when due in the next N days or overdue (0 = off)
    "tag": "stimworld",         # in when tagged with this
    "cap": 150,
    "high_at": None,            # priority score at or above which a task is High
    "critical_at": None,        # ... and Critical
    "status_markers": {},       # Status value -> in_progress, waiting, watching or ongoing
    "default_stream": "projects",
    "project_streams": {},      # project gid -> stream key
    "show_fields": [],          # other custom fields shown on tasks
}


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def merged_config(saved: dict | None) -> dict:
    cfg = {**DEFAULT_ASANA, **(saved or {})}
    for k in ("include_statuses", "exclude_statuses", "show_fields"):
        cfg[k] = list(cfg.get(k) or [])
    for k in ("status_markers", "project_streams"):
        cfg[k] = dict(cfg.get(k) or {})
    return cfg


def clean_config(current: dict, changes: dict) -> dict:
    """Validate a change to the Asana settings."""
    from .work import ValidationError

    cfg = merged_config(current)
    for key, value in (changes or {}).items():
        if key not in DEFAULT_ASANA:
            continue
        if key == "enabled":
            cfg[key] = bool(value)
        elif key in ("workspace", "priority_field", "status_field", "default_stream"):
            cfg[key] = str(value).strip() or None if value is not None else None
        elif key == "tag":
            cfg[key] = str(value or "").strip().lstrip("#").lower() or None
        elif key in ("include_statuses", "exclude_statuses", "show_fields"):
            cfg[key] = [str(v) for v in (value or []) if str(v).strip()][:50]
        elif key in ("min_priority", "high_at", "critical_at"):
            if value in (None, ""):
                cfg[key] = None
            else:
                try:
                    cfg[key] = float(value)
                except (TypeError, ValueError):
                    raise ValidationError("Priority scores are numbers") from None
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
        elif key == "status_markers":
            cfg[key] = {str(k): v for k, v in (value or {}).items() if v in MARKERS}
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


def field_text(task: dict, name: str | None) -> str | None:
    f = field(task, name)
    if not f:
        return None
    if f.get("enum_value"):
        return f["enum_value"].get("name")
    return f.get("display_value") or None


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


def reasons(task: dict, cfg: dict, today: date, now: datetime) -> list[str]:
    """Why a task is in the slice; empty when it isn't."""
    if task.get("completed"):
        return []
    status = field_text(task, cfg["status_field"])
    if status and status in cfg["exclude_statuses"]:
        return []
    why = []
    if cfg["tag"] and any((t.get("name") or "").lower() == cfg["tag"] for t in task.get("tags") or []):
        why.append("tag")
    if status and status in cfg["include_statuses"]:
        why.append("status")
    s = score(task, cfg["priority_field"])
    if cfg["min_priority"] is not None and s is not None and s >= cfg["min_priority"]:
        why.append("priority")
    if cfg["modified_days"] and task.get("modified_at"):
        try:
            if datetime.fromisoformat(task["modified_at"].replace("Z", "+00:00")) >= now - timedelta(days=cfg["modified_days"]):
                why.append("recent")
        except ValueError:
            pass
    due = task.get("due_on") or (task.get("due_at") or "")[:10]
    if cfg["due_days"] and due:
        try:
            if date.fromisoformat(due) <= today + timedelta(days=cfg["due_days"]):
                why.append("due")
        except ValueError:
            pass
    return why


def _epoch(text: str | None) -> float:
    try:
        return datetime.fromisoformat(str(text).replace("Z", "+00:00")).timestamp() if text else 0.0
    except ValueError:
        return 0.0


def rank_key(task: dict, cfg: dict) -> tuple:
    """Highest priority score first, then the most recently changed."""
    s = score(task, cfg["priority_field"])
    return (-(s if s is not None else float("-inf")), -_epoch(task.get("modified_at")), task["gid"])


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
                due_full = full if full is not None else (
                    not last_full or now - datetime.fromisoformat(last_full) >= FULL_EVERY or st.get("workspace") != ws)
                started = _iso(now)
                if due_full:
                    tasks = await self.client.my_tasks(ws, _iso(now - KEEP_COMPLETED))
                    self._store(tasks, replace=True)
                    self._set_status(last_full=started, last_sync=started, workspace=ws)
                else:
                    since = st.get("last_sync") or started
                    tasks = await self.client.my_tasks(ws, since, since)
                    self._store(tasks, replace=False)
                    self._set_status(last_sync=started)
            except AsanaError as err:
                log.warning("Asana: %s", err)
                self._set_status(ok=False, error=str(err), at=_iso(self.clock()))
                return False
            self._set_status(ok=True, error=None, at=_iso(self.clock()))
            return self.apply() or pushed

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
        top.sort(key=lambda t: rank_key(t, cfg))
        chosen, over = top[:cfg["cap"]], top[cfg["cap"]:]
        for t in tasks:  # subtasks assigned to you, open or done lately, under chosen parents
            parent = (t.get("parent") or {}).get("gid")
            if parent:
                nested.setdefault(parent, []).append(t)
        return {"chosen": chosen, "over": over, "nested": nested, "reasons": {g: why for g, (_, why) in candidates.items()},
                "by_gid": by_gid}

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
        statuses = Counter(field_text(t, cfg["status_field"]) or "(none)" for t in open_tasks) if cfg["status_field"] else Counter()
        chosen_statuses = Counter(field_text(t, cfg["status_field"]) or "(none)" for t in chosen) if cfg["status_field"] else Counter()
        return {
            "config": cfg,
            "suggest": self.suggest(open_tasks),
            "open": len(open_tasks),
            "in_slice": len(chosen) + len(sel["over"]),
            "bringing": len(chosen),
            "over_cap": len(sel["over"]),
            "subtasks_inside": sum(len(sel["nested"].get(t["gid"], [])) for t in chosen),
            "by_reason": dict(why),
            "projects": [{"gid": g, "name": n, "count": projects.get((g, n), 0), "open": c}
                         for (g, n), c in all_projects.most_common()],
            "statuses": [{"name": n, "open": c, "count": chosen_statuses.get(n, 0)} for n, c in statuses.most_common()],
            "fields": self.fields(open_tasks),
            "sample": [{"title": self._title(t, sel), "score": score(t, cfg["priority_field"]),
                        "status": field_text(t, cfg["status_field"]), "project": project_of(t)[1],
                        "modified": t.get("modified_at"), "why": sel["reasons"].get(t["gid"], [])} for t in chosen[:12]],
        }

    def suggest(self, open_tasks: list[dict]) -> dict:
        """Sensible first settings, worked out from your own fields and values."""
        import re
        fields = self.fields(open_tasks)
        numbers = [f for f in fields if f["type"] == "number" and f["used"]]
        enums = [f for f in fields if f["type"] != "number" and f["used"]]
        prio = next((f for f in numbers if re.search(r"priority|score|rank|rice|impact", f["name"], re.I)), None) \
            or next((f for f in enums if re.search(r"priority|urgency", f["name"], re.I)), None) \
            or (numbers[0] if numbers else None)
        status = next((f for f in enums if re.search(r"status|stage|state|progress", f["name"], re.I)), None)
        out: dict = {"priority_field": prio["name"] if prio else None, "status_field": status["name"] if status else None,
                     "include_statuses": [], "exclude_statuses": [], "min_priority": None}
        if status:
            names = [v["name"] for v in status["values"]]
            out["include_statuses"] = [n for n in names if re.search(
                r"progress|doing|block|review|active|current|wip|this week|today|urgent|waiting", n, re.I)]
            out["exclude_statuses"] = [n for n in names if re.search(
                r"hold|backlog|someday|later|done|complete|closed|cancel|park|icebox|archive|won.?t", n, re.I)
                and n not in out["include_statuses"]]
        if prio and prio["type"] == "number":
            scores = sorted(s for s in (score(t, prio["name"]) for t in open_tasks) if s is not None)
            if len(scores) >= 4:
                q = scores[int(len(scores) * 0.75)]  # the top quarter of your scores
                out["min_priority"] = round(q) if q >= 10 else round(q, 1)
        return out

    @staticmethod
    def fields(tasks: list[dict]) -> list[dict]:
        """Custom fields on your open tasks, with their commonest values."""
        info: dict[str, dict] = {}
        for t in tasks:
            for f in t.get("custom_fields") or []:
                name = f.get("name")
                if not name:
                    continue
                entry = info.setdefault(name, {"name": name, "type": f.get("resource_subtype") or "text", "used": 0,
                                               "values": Counter(), "min": None, "max": None})
                value = (f.get("enum_value") or {}).get("name") if f.get("enum_value") else f.get("display_value")
                if value in (None, ""):
                    continue
                entry["used"] += 1
                if f.get("number_value") is not None:
                    n = float(f["number_value"])
                    entry["min"] = n if entry["min"] is None else min(entry["min"], n)
                    entry["max"] = n if entry["max"] is None else max(entry["max"], n)
                else:
                    entry["values"][str(value)] += 1
        out = []
        for e in sorted(info.values(), key=lambda e: -e["used"]):
            out.append({**e, "values": [{"name": n, "count": c} for n, c in e["values"].most_common(20)]})
        return out

    @staticmethod
    def _title(t: dict, sel: dict) -> str:
        parent = t.get("parent") or {}
        name = " ".join((t.get("name") or "").split())[:300] or "(untitled)"
        if parent.get("gid"):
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
        with self.db.tx():
            for gid, t in chosen.items():
                changed = self._upsert(t, cfg, sel, now, baseline) or changed
            # known items whose task left the slice, was completed or came back
            for row in self.db.all("SELECT * FROM items WHERE source = 'asana' AND status IN ('open', 'done', 'gone')"):
                extra = json.loads(row["extra"] or "{}")
                if extra.get("deleted") or extra.get("push") or row["source_id"] in chosen:
                    continue
                t = sel["by_gid"].get(row["source_id"])
                if t and t.get("completed") and row["status"] == "open":
                    self.db.run("UPDATE items SET status = 'done', completed_at = ?, completed_by = 'source', in_progress = 0, "
                                "waiting = 0, watching = 0, ongoing = 0, focus_day = NULL, updated_at = ? WHERE id = ?",
                                (now, now, row["id"]))
                    self.work.log("completed", row["id"], {"by": "asana"})
                    changed = True
                elif row["status"] == "open":
                    # out of the slice (moved out, re-prioritised, reassigned): off the lists, quietly
                    self.db.run("UPDATE items SET status = 'gone', updated_at = ? WHERE id = ?", (now, row["id"]))
                    self.work.log("left", row["id"], {"source": "asana"})
                    changed = True
            if baseline:
                self.db.kv_set("asana_baseline", now)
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

    def _upsert(self, t: dict, cfg: dict, sel: dict, now: str, baseline: bool) -> bool:
        gid = t["gid"]
        title = self._title(t, sel)
        s = score(t, cfg["priority_field"])
        status = field_text(t, cfg["status_field"])
        subtasks = [{"gid": c["gid"], "name": c.get("name") or "", "completed": bool(c.get("completed"))}
                    for c in sel["nested"].get(gid, [])]
        projects = [(m.get("project") or {}).get("name") for m in t.get("memberships") or [] if (m.get("project") or {}).get("name")]
        meta = {"status": status, "score": s, "projects": projects, "subtasks": subtasks,
                "fields": {n: field_text(t, n) for n in cfg["show_fields"] if field_text(t, n)},
                "why": sel["reasons"].get(gid, [])}
        due = t.get("due_at") or t.get("due_on")
        importance = self._importance(s, cfg)
        key = f"asana:task:{gid}"
        row = self.work.item_by_key(key)
        if row is None:
            stream = self._stream(t, cfg)
            marker = cfg["status_markers"].get(status or "")
            cur = self.db.run(
                "INSERT INTO items (key, source, source_id, kind, title, link, importance, primary_stream_id, due, "
                "in_progress, waiting, watching, ongoing, created_at, updated_at, source_title, source_status, source_due, "
                "source_seen_at, source_rank, source_updated_at, extra) "
                "VALUES (?, 'asana', ?, 'task', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (key, gid, title, t.get("permalink_url"), importance, stream["id"] if stream else None, due,
                 int(marker == "in_progress"), int(marker == "waiting"), int(marker == "watching"), int(marker == "ongoing"),
                 now, now, title, "open", due, now, s, t.get("modified_at"),
                 json.dumps({**meta, "auto_importance": importance, "marker": marker})))
            if stream:
                self.db.run("INSERT INTO item_streams (item_id, stream_id) VALUES (?, ?)", (cur.lastrowid, stream["id"]))
            self.work.log("baseline" if baseline else "appeared", cur.lastrowid, {"source": "asana"})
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
        # Status changes in Asana set the markers they map to (and clear the one it had).
        if status != extra.get("status"):
            old_marker = extra.get("marker")
            new_marker = cfg["status_markers"].get(status or "")
            if old_marker in MARKERS:
                changes[old_marker] = 0
            if new_marker in MARKERS:
                changes[new_marker] = 1
            extra["marker"] = new_marker
        if row["status"] == "gone":
            changes["status"] = "open"
        if row["status"] == "done" and row["completed_by"] == "source" and not t.get("completed"):
            changes.update({"status": "open", "completed_at": None, "completed_by": None})
        new_extra = {**extra, **meta, "auto_importance": importance}
        moved = bool(changes)
        changes.update({"source_rank": s, "source_updated_at": t.get("modified_at"), "source_title": title,
                        "source_due": due, "source_seen_at": now, "link": t.get("permalink_url") or row["link"],
                        "extra": json.dumps(new_extra)})
        sets = ", ".join(f"{k} = :{k}" for k in changes)
        self.db.run(f"UPDATE items SET {sets}{', updated_at = :now' if moved else ''} WHERE id = :id",
                    {**changes, "now": now, "id": row["id"]})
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

    async def set_subtask(self, gid: str, completed: bool) -> None:
        if not self.client:
            raise AsanaError("Asana isn't connected")
        async with self._lock:
            task = await self.client.set_completed(gid, completed)
            self._store([task], replace=False)
            self.apply()
