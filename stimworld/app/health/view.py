"""What Health shows (health)
For: everything the Health pages show — sleep, today's doses, medicines with their supply and schedule, the check-in, history and records — worked out from health.db.
Remember: this only reads. It runs Wellbeing's own logic (health/wellbeing) so the numbers match Wellbeing's exactly."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from .wellbeing import medical
from .wellbeing.db import Database
from .wellbeing.engine import Engine
from .wellbeing.engine.basics import amount_text, parse
from .wellbeing.schedule import describe_time

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
STATUS = {"scheduled": "later", "due": "due", "taken": "taken", "skipped": "skipped", "missed": "missed"}
CHECKIN_KINDS = ("rating", "tags")
HISTORY_DAYS = 7


class ReadOnly(Database):
    """Wellbeing's database, opened so nothing can change it."""

    def connect(self):
        return _read_only(self.path)


def health_view(path: Path, tz: ZoneInfo, now: datetime, owner: str = "wellbeing") -> dict | None:
    if not Path(path).exists():
        return None
    db = ReadOnly(Path(path))
    with db.connect() as conn:
        row = conn.execute("SELECT id FROM users ORDER BY id LIMIT 1").fetchone()
    if not row:
        return None
    uid = row[0]
    e = Engine(db, None, tz, clock=lambda: now)
    trackers = db.list_trackers(uid, include_hidden=False)
    meds = [t for t in trackers if t["kind"] == "medication"]
    return {
        "owner": owner,
        "sleep": _sleep(e.sleep_view(uid, 28), tz),
        "doses": [_dose(d) for d in e.doses_today(uid)],
        "dose_days": _dose_days(db, uid, now.astimezone(tz).date()),
        "medicines": [_medicine(e, uid, t) for t in meds],
        "checkin": {"questions": _questions(db, uid, trackers, now.astimezone(tz).date().isoformat())},
        "history": _history(db, uid, trackers, now.astimezone(tz).date(), tz),
        "records": _records(db, uid),
        "settings": _settings(e, uid, trackers),
    }


def _sleep(view: dict, tz: ZoneInfo) -> dict:
    nights = sorted(view["nights"], key=lambda n: n["night"])
    recent = nights[-14:]
    return {
        "goal_min": round((view.get("goal") or 8) * 60),
        "nights": [{"night": n["night"], "start": n["start"], "end": n["end"], "asleep_min": n["asleep"],
                    "in_bed_min": n["in_bed"], "source": "you" if n["source"] in ("you", "removed") else "home_assistant"}
                   for n in nights],
        "usual_bed": _usual([n["start"] for n in recent], tz, evening=True),
        "usual_up": _usual([n["end"] for n in recent], tz, evening=False),
    }


def _usual(times: list[str], tz: ZoneInfo, evening: bool) -> str | None:
    """The average clock time, to the nearest 5 minutes. Bedtimes after midnight count as late, not early."""
    if not times:
        return None
    mins = []
    for t in times:
        local = parse(t).astimezone(tz)
        m = local.hour * 60 + local.minute
        mins.append(m + 1440 if evening and m < 12 * 60 else m)
    avg = round(sum(mins) / len(mins) / 5) * 5 % 1440
    return describe_time(f"{avg // 60:02d}:{avg % 60:02d}")


def _dose(d: dict) -> dict:
    status = STATUS.get(d["status"], "later")
    if status == "due" and d.get("snoozed_until"):
        status = "later"
    return {"id": d["dose_id"], "medicine_id": d["tracker_id"], "time": describe_time(d["time"]), "amount": d["amount"],
            "status": status, "taken_at": _taken_at(d) if status == "taken" else None}


def _taken_at(d: dict) -> str | None:
    if not d.get("resolved_at"):
        return None
    return f"{d['local_day']}T{d['resolved_at']}:00"


def _medicine(e: Engine, uid: str, t: dict) -> dict:
    cfg = t["config"]
    supply = e.get_supply(uid, t["id"])
    sched = e.get_schedule(uid, t["id"])
    status = supply.get("status") or {}
    s = sched["settings"]
    return {
        "id": t["id"], "name": t["name"], "strength": amount_text(cfg, 1),
        "schedule": _schedule_text(s) if sched["enabled"] else "No reminders",
        "left": status.get("stock") if supply["settings"]["enabled"] else None,
        "counted_as": cfg.get("counted_as") or "dose",
        "runs_out": status.get("runs_out"), "script_by": status.get("script_by"), "doctor_by": status.get("plan_by"),
        "pickup_from": status.get("pickup_from"),
        "days_left": status.get("days_left"),
        "details": {"dose": cfg.get("dose"), "unit": cfg.get("unit") or "", "counted_as": cfg.get("counted_as") or "dose",
                    "quantity": cfg.get("quantity") or 1, "group": t.get("group_name") or "", "notes": cfg.get("notes") or "",
                    "schedule": {**s, "enabled": sched["enabled"]}, "supply": supply["settings"]},
    }


def _schedule_text(s: dict) -> str:
    if s["mode"] == "wake":
        when = "when you wake" if not s.get("wake_after") else f"{s['wake_after']} min after you wake"
    elif s["mode"] == "after":
        when = "timed from another dose"
    else:
        times = [describe_time(t) for t in s["times"]]
        when = " and ".join([", ".join(times[:-1]), times[-1]] if len(times) > 1 else times)
    days = s["days"]
    if days["mode"] == "weekdays" and len(days["weekdays"]) < 7:
        return f"{when} on {', '.join(WEEKDAYS[d] for d in days['weekdays'])}"
    if days["mode"] == "interval":
        return f"{when} every {days['every']} days"
    return f"{when} every day"


def _choices(t: dict) -> list[str]:
    cfg = t["config"]
    if t["kind"] == "tags":
        return list(cfg.get("options") or [])
    labels = cfg.get("labels") or []
    return labels or [str(v) for v in range(cfg.get("min", 1), cfg.get("max", 5) + 1)]


def _answer(t: dict, entry: dict) -> list[str]:
    if t["kind"] == "tags":
        return list(entry.get("value_json") or [])
    labels, lo = t["config"].get("labels") or [], t["config"].get("min", 1)
    v = entry.get("value_num")
    if v is None:
        return []
    i = int(v) - lo
    return [labels[i]] if 0 <= i < len(labels) else [str(int(v))]


def _questions(db: Database, uid: str, trackers: list[dict], today: str) -> list[dict]:
    latest = {}
    for entry in sorted(db.list_entries(uid, today, today), key=lambda x: x["logged_at"]):
        latest[entry["tracker_id"]] = entry
    out = []
    for t in trackers:
        if t["kind"] in CHECKIN_KINDS:
            out.append({"key": t["key"], "name": t["name"], "choices": _choices(t), "many": t["kind"] == "tags",
                        "chosen": _answer(t, latest[t["id"]]) if t["id"] in latest else []})
    return out


def _value_text(t: dict, entry: dict) -> str:
    kind, cfg = t["kind"], t["config"]
    if kind in CHECKIN_KINDS:
        return ", ".join(_answer(t, entry))
    if kind == "medication":
        return amount_text(cfg, entry.get("value_num") or 1)
    if kind == "sleep":
        return _length(round((entry.get("value_num") or 0) * 60))
    if kind == "factor":
        if cfg.get("mode") == "bool":
            return "Yes" if entry.get("value_num") else "No"
        return f"{entry.get('value_num') or 0:g} {cfg.get('unit') or ''}".strip()
    if kind == "symptom":
        return ["None", "Mild", "Moderate", "Severe"][min(3, int(entry.get("value_num") or 0))]
    return (entry.get("note") or "").strip()[:80] or "Noted"


def _length(minutes: int) -> str:
    h, m = divmod(minutes, 60)
    return f"{h} h {m} min" if h and m else (f"{h} h" if h else f"{m} min")


DOSE_DAYS = 35  # as far back as the calendar's worked time


def _dose_days(db: Database, uid: str, today) -> list[dict]:
    """Every dose of the last weeks and today, for the calendar: when it was due and what happened. Cancelled ones aren't shown."""
    first = (today - timedelta(days=DOSE_DAYS)).isoformat()
    with db.connect() as conn:
        rows = conn.execute("SELECT tracker_id, local_day, local_time, status, resolved_at FROM doses WHERE user_id = ? AND local_day >= ? "
                            "AND local_day <= ? AND status != 'cancelled' ORDER BY due_at, tracker_id", (uid, first, today.isoformat())).fetchall()
    def status(r) -> str:  # one never answered on an earlier day says so, not "later"
        s = STATUS.get(r["status"], "later")
        return "not answered" if s in ("due", "later") and r["local_day"] < today.isoformat() else s
    return [{"medicine_id": r["tracker_id"], "day": r["local_day"], "time": r["local_time"], "status": status(r),
             "taken_at": r["resolved_at"] if r["status"] == "taken" else None} for r in rows]


def _history(db: Database, uid: str, trackers: list[dict], today, tz: ZoneInfo) -> list[dict]:
    by_id = {t["id"]: t for t in trackers}
    first = (today - timedelta(days=HISTORY_DAYS - 1)).isoformat()
    days: dict[str, list[dict]] = {}
    for entry in db.list_entries(uid, first, today.isoformat()):
        t = by_id.get(entry["tracker_id"])
        if not t or t["kind"] in ("note", "gratitude"):
            continue  # what you wrote stays in Wellbeing's journal for now
        at = parse(entry["logged_at"]).astimezone(tz)
        days.setdefault(entry["day"], []).append(
            {"at": at, "time": describe_time(at.strftime("%H:%M")), "name": t["name"], "value": _value_text(t, entry)})
    out = []
    for day in sorted(days, reverse=True):
        entries = sorted(days[day], key=lambda x: x["at"])
        mood = next((x["value"] for x in reversed(entries) if x["name"] == "Mood"), None)
        out.append({"day": day, "mood": mood, "entries": [{k: x[k] for k in ("time", "name", "value")} for x in entries]})
    return out


def _records(db: Database, uid: str) -> list[dict]:
    with db.connect() as conn:
        conn.row_factory = sqlite3.Row
        items = medical.list_items(conn, uid)
    keep = ("id", "kind", "title", "status", "start_day", "end_day", "due_day", "who", "region", "notes")
    return [{k: item.get(k) for k in keep} | {"notes": item.get("notes") or ""} for item in items]


@contextmanager
def _read_only(path: Path):
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()



SETTINGS = ("devices", "speakers", "tts_entity", "announce_only_home", "quiet", "snooze_minutes", "group_doses", "swipe_away", "undo",
            "paused_until", "checkins", "hydration", "wake")


def _settings(e: Engine, uid: str, trackers: list[dict]) -> dict:
    """The person's own reminder settings that Settings → Health shows, and the sleep goal."""
    person = e.get_person(uid)
    sleep = next((t for t in trackers if t["kind"] == "sleep"), None)
    return {**{k: person[k] for k in SETTINGS}, "sleep_goal": (sleep or {}).get("config", {}).get("goal") or 8}
