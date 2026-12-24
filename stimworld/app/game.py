"""Landfall valley: the game view of Stimworld.

The valley is a colony that grows with your work. This module turns Stimworld's own records into what the valley
needs: today's tasks as buildings, how many tasks each stream has finished (which sets its buildings' tier), how many
days you've been active, and the supplies you've earned to build with.

Supplies are earned by effort, never lost (see docs/PLAN.md and the Landfall design notes):
  * finishing a task earns by its importance: low 1, normal 3, high 5, critical 8. Items that come in by the
    dozen (emails and Home Assistant to-do list items) earn 1;
  * focus time (timers and pomodoro rounds) earns 1 for every 6 minutes;
  * each source is capped per day (24 for tasks, 24 for focus) and a day earns at most 40, about one good day's
    work. So a long evening or a flood of small items doesn't run away with it.
Nothing decays and there are no streaks: "days in the valley" counts the days you did something, in any order.
"""
from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone
from typing import Any

IMPORTANCE_POINTS = {"low": 1, "normal": 3, "high": 5, "critical": 8}
SMALL_SOURCES = {"email", "ha_todo"}
TASK_CAP, FOCUS_CAP, DAY_CAP = 24, 24, 40
FOCUS_MINUTES_PER_POINT = 6
MAX_PER_SIDE = 12  # task plots on each bank of the river

# Home Assistant entities the valley reads, where they exist
BATTERY = "sensor.garage_sigen_inverter_battery_state_of_charge"
SOLAR = "sensor.garage_sigen_inverter_pv_power"
WEATHER = "weather.forecast_home"
DEE = "vacuum.dee"
# Your Wellbeing Tracker app: today's doses, reminders waiting and supply, all in one sensor's attributes
WELLBEING = "sensor.wellbeing_pops_reminders_waiting"
SOURCE_NAMES = {"asana": "Asana", "ha_todo": "Home Assistant to-do", "email": "Email", "outlook": "Outlook", "local": "Stimworld",
                "calendar": "Calendar", "jira": "Jira"}  # the robot vacuum: Dee sweeps the home bank while it's cleaning


def _local_day(stamp: str | None, tz) -> date | None:
    if not stamp:
        return None
    try:
        dt = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    except ValueError:
        return None
    return (dt if dt.tzinfo else dt.replace(tzinfo=tz)).astimezone(tz).date()


def _moment(stamp: str | None) -> datetime | None:
    try:
        dt = datetime.fromisoformat(str(stamp).replace("Z", "+00:00"))
    except (ValueError, TypeError):
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def started(db) -> datetime | None:
    """When this valley began: work before it doesn't count (a fresh valley starts with nothing reclaimed)."""
    doc = get_doc(db, START_DOC)["data"] or {}
    return _moment(doc.get("at"))


def _counts(stamp: str | None, start: datetime | None) -> bool:
    if start is None:
        return True
    at = _moment(stamp)
    return at is not None and at >= start


def restart(db, now: datetime) -> dict:
    """Start the valley again from now: no supplies, days or reclaimed ruins yet. Work stays in Stimworld."""
    return set_doc(db, START_DOC, {"at": now.astimezone(timezone.utc).isoformat()})


def ledger(db, tz) -> dict[str, dict]:
    """Supplies earned per local day since the valley began: {day: {"tasks": n, "focus": n, "total": n}}."""
    days: dict[str, dict] = {}
    start = started(db)
    for r in db.all("SELECT source, importance, completed_at FROM items WHERE status = 'done' AND completed_at IS NOT NULL"):
        if not _counts(r["completed_at"], start):
            continue
        d = _local_day(r["completed_at"], tz)
        if not d:
            continue
        pts = 1 if r["source"] in SMALL_SOURCES else IMPORTANCE_POINTS.get(r["importance"], 3)
        e = days.setdefault(d.isoformat(), {"tasks": 0, "focus_s": 0})
        e["tasks"] += pts
    for r in db.all("SELECT started_at, ended_at FROM time_entries WHERE ended_at IS NOT NULL"):
        if not _counts(r["started_at"], start):
            continue
        d = _local_day(r["started_at"], tz)
        try:
            secs = (datetime.fromisoformat(r["ended_at"].replace("Z", "+00:00")) - datetime.fromisoformat(r["started_at"].replace("Z", "+00:00"))).total_seconds()
        except (ValueError, AttributeError, TypeError):
            continue
        if not d or secs <= 0:
            continue
        days.setdefault(d.isoformat(), {"tasks": 0, "focus_s": 0})["focus_s"] += secs
    out = {}
    for day, e in sorted(days.items()):
        tasks = min(TASK_CAP, e["tasks"])
        focus = min(FOCUS_CAP, int(e["focus_s"] // (FOCUS_MINUTES_PER_POINT * 60)))
        total = min(DAY_CAP, tasks + focus)
        if total > 0:
            out[day] = {"tasks": tasks, "focus": focus, "total": total}
    return out


def _time_label(stamp: str | None, tz) -> str:
    if not stamp or len(stamp) <= 10:
        return ""
    try:
        dt = datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone(tz)
    except ValueError:
        return ""
    return dt.strftime("%-I:%M%p").lower()


def _due_label(due: str | None, today: date, tz) -> str | None:
    d = _local_day(due, tz) if due and len(due) > 10 else (date.fromisoformat(due[:10]) if due else None)
    if not d:
        return None
    t = _time_label(due, tz)
    word = "Today" if d == today else "Tomorrow" if (d - today).days == 1 else "Overdue" if d < today else d.strftime("%a %-d %b")
    return f"{word} {t}".strip()


def _is_dose(item: dict, meds: set[str]) -> bool:
    """A to-do like "Take Brightleaf (8:00am)" from the Wellbeing Tracker: the clinic shows those, not a building."""
    t = (item.get("title") or "").strip().lower()
    return item.get("source") == "ha_todo" and t.startswith("take ") and any(t[5:].startswith(m) for m in meds)


def tasks_for(items: list[dict], streams: dict[int, dict], today: date, tz, meds: set[str] | None = None) -> list[dict]:
    """Today's work as the valley's buildings, by Stimworld's own Today rules: what's on Today (planned, due, carried
    or in focus) and what got done today. Doses are left to the clinic."""
    chosen = []
    meds = {m.lower() for m in (meds or set())}
    for i in items:
        done_today = i["status"] == "done" and _local_day(i["completed_at"], tz) == today
        live = i["status"] == "open" and (i["today"] or i["focus"])
        if not (done_today or live) or _is_dose(i, meds):
            continue
        sid = i["primary_stream_id"] or (i["streams"][0] if i["streams"] else None)
        s = streams.get(sid) if sid else None
        ctx = s["context"] if s else (i["contexts"][0] if i["contexts"] else "home")
        stage = "built" if done_today else "waiting" if i.get("waiting") else "started" if i.get("in_progress") else "planned"
        conns = i.get("connections") or []
        subs = [c for c in conns if c.get("kind") == "subtask" and c.get("status") != "archived"]
        waiting_on = [c["title"] for c in conns if c.get("kind") == "depends_on" and c.get("status") == "open"]
        t: dict[str, Any] = {
            "id": i["id"], "title": i["title"], "ctx": ctx, "stream": s["name"] if s else "Other",
            "stage": stage, "focus": bool(i["focus"]) and stage != "built", "importance": i["importance"],
            "blocks": [c["other"] for c in conns if c.get("kind") == "blocks" and c.get("other")],
        }
        if subs:
            t["subtasks"] = [1 if c["status"] == "done" else 0 for c in subs][:8]
        if i.get("estimate"):
            t["estimate"] = i["estimate"]
        due = _due_label(i.get("due"), today, tz)
        if due:
            t["due"] = due
        if stage == "waiting" and waiting_on:
            t["waiting"] = waiting_on[0]
        t["supplies"] = 1 if i.get("source") in SMALL_SOURCES else IMPORTANCE_POINTS.get(i.get("importance") or "normal", 3)
        t["source"] = SOURCE_NAMES.get(i.get("source") or "", (i.get("source") or "Stimworld").replace("_", " ").capitalize())
        if i.get("overdue"):
            t["overdue"] = True
        if i.get("carried"):
            t["carried"] = True
        if i.get("seconds"):
            t["minutes"] = round(i["seconds"] / 60)
        rank = (0 if t["focus"] else 1 if stage == "started" else 2 if stage in ("planned", "waiting") else 3)
        chosen.append((rank, t))
    chosen.sort(key=lambda x: x[0])
    out, per = [], {"home": 0, "work": 0}
    for _, t in chosen:  # there are only so many plots on each bank: the rest are listed without a building
        per[t["ctx"]] = per.get(t["ctx"], 0) + 1
        if per[t["ctx"]] > MAX_PER_SIDE:
            t["plot"] = False
        out.append(t)
    ids = {t["id"] for t in out}
    for t in out:
        t["blocks"] = [b for b in t["blocks"] if b in ids]
    return out


def stream_done(db, streams: dict[int, dict]) -> dict[str, int]:
    counts: dict[str, int] = {}
    start = started(db)
    for r in db.all("SELECT COALESCE(i.primary_stream_id, (SELECT stream_id FROM item_streams s WHERE s.item_id = i.id LIMIT 1)) AS sid, i.completed_at "
                    "FROM items i WHERE i.status = 'done'"):
        if not _counts(r["completed_at"], start):
            continue
        s = streams.get(r["sid"])
        name = s["name"] if s else "Other"
        counts[name] = counts.get(name, 0) + 1
    return counts


def finished_count(db) -> int:
    start = started(db)
    return sum(1 for r in db.all("SELECT completed_at FROM items WHERE status = 'done'") if _counts(r["completed_at"], start))


async def _state(ha, entity: str) -> dict | None:
    try:
        return await ha.get_state(entity) if ha.configured else None
    except Exception:  # noqa: BLE001 - the valley still works without its readings
        return None


def _number(state: dict | None) -> float | None:
    try:
        return float(state["state"]) if state else None
    except (TypeError, ValueError, KeyError):
        return None


def _clock(hhmm: str) -> str:
    try:
        h, m = (int(x) for x in hhmm.split(":")[:2])
    except (ValueError, AttributeError):
        return hhmm or ""
    return f"{(h % 12) or 12}:{m:02d}{'am' if h < 12 else 'pm'}"


def wellbeing_from(state: dict | None, now: datetime) -> dict | None:
    """The clinic's view of your Wellbeing Tracker: today's doses, which are due now, and supply or script alerts."""
    if not state or not isinstance(state.get("attributes"), dict) or "doses" not in state["attributes"]:
        return None
    a = state["attributes"]
    reminders = {r.get("tracker_id"): r for r in a.get("inbox") or [] if r.get("kind") in ("dose", "medication") and r.get("id")}
    doses = []
    for d in a.get("doses") or []:
        try:
            h, m = (int(x) for x in str(d.get("time", "")).split(":")[:2])
            at = now.replace(hour=h, minute=m, second=0, microsecond=0)
        except ValueError:
            at = None
        status = d.get("status") or "scheduled"
        due = status not in ("taken", "skipped") and at is not None and at <= now
        r = reminders.get(d.get("tracker_id"))
        doses.append({"id": d.get("dose_id"), "tracker": d.get("tracker_id"), "name": d.get("name"), "amount": d.get("amount"),
                      "at": _clock(d.get("time", "")), "status": status, "taken": status == "taken", "due": due,
                      "reminder": r.get("id") if r else None})
    alerts = []
    for s in a.get("supply") or []:
        for al in s.get("alerts") or []:
            alerts.append({"name": s.get("name"), "level": al.get("level"), "text": al.get("text")})
    low = [{"name": s.get("name"), "days": s.get("days_left"), "runs_out": s.get("runs_out_text")}
           for s in a.get("supply") or [] if isinstance(s.get("days_left"), (int, float)) and s["days_left"] <= 7]
    water = None
    w = a.get("water")
    nag = next((r for r in a.get("inbox") or [] if r.get("kind") == "hydration"), None)
    if isinstance(w, dict) and w.get("today") is not None:
        water = {"today": w["today"], "goal": w.get("goal"), "unit": w.get("unit") or "glasses", "step": w.get("step") or 1}
    elif nag:
        m = re.search(r"([\d.]+) of ([\d.]+) (\w+)", nag.get("message") or "")
        if m:
            num = lambda x: int(float(x)) if float(x) == int(float(x)) else float(x)
            water = {"today": num(m.group(1)), "goal": num(m.group(2)), "unit": m.group(3), "step": 1}
    if water:
        water["reminder"] = nag.get("id") if nag else None
    return {"person": a.get("person"), "doses": doses, "alerts": alerts, "low": low, "water": water,
            "doctor": (a.get("doctor") or {}).get("by_text"), "panel": a.get("panel_path")}


def wellbeing_days(db, today: date, well: dict | None) -> int:
    """Days since the valley began with every one of that day's doses taken. Not a streak: a missed day just doesn't count."""
    doc = get_doc(db, WELL_DOC)["data"] or {}
    if well and well["doses"]:
        entry = [sum(1 for d in well["doses"] if d["taken"]), len(well["doses"])]
        if doc.get(today.isoformat()) != entry:
            doc[today.isoformat()] = entry
            set_doc(db, WELL_DOC, doc)
    start = started(db)
    first = start.date().isoformat() if start else ""
    return sum(1 for day, (taken, total) in doc.items() if day >= first and total and taken >= total)


MEET_DOC = "valley/meetings-held"


def meetings_held(db, today: date, meetings: list[dict]) -> int:
    """Meetings that have ended since the valley began, kept a day at a time: the gazebo grows with them."""
    doc = get_doc(db, MEET_DOC)["data"] or {}
    done = sum(1 for m in meetings if m.get("past"))
    if done > doc.get(today.isoformat(), 0):
        doc[today.isoformat()] = done
        set_doc(db, MEET_DOC, doc)
    start = started(db)
    first = start.date().isoformat() if start else ""
    return sum(n for day, n in doc.items() if day >= first)


async def log_dose(engine, tracker_id: int) -> bool:
    well = wellbeing_from(await _state(engine.ha, WELLBEING), engine.clock())
    dose = next((d for d in (well or {}).get("doses", []) if d["tracker"] == tracker_id), None)
    if not dose:
        return False
    data = {"medication": dose["name"]}
    if well.get("person"):
        data["person"] = well["person"]
    return await engine.ha.call_service("wellbeing_tracker", "log_dose", data)


async def log_water(engine, amount: float) -> bool:
    """Water from the valley or Today: Wellbeing adds it to today's total, answering a water reminder that's waiting."""
    well = wellbeing_from(await _state(engine.ha, WELLBEING), engine.clock())
    data = {"item": "Water", "value": amount}
    if well and well.get("person"):
        data["person"] = well["person"]
    return await engine.ha.call_service("wellbeing_tracker", "log", data)


async def water_now(engine) -> dict | None:
    well = wellbeing_from(await _state(engine.ha, WELLBEING), engine.clock())
    return (well or {}).get("water")


async def snooze_dose(engine, reminder_id: int) -> bool:
    return await engine.ha.call_service("wellbeing_tracker", "answer_reminder", {"reminder_id": reminder_id, "answer": "snooze"})


async def game_view(engine) -> dict:
    now = engine.clock()
    today, tz = now.date(), engine.tz
    streams = {s["id"]: s for s in engine.work.streams(include_archived=True)}
    items = engine.work.items_for_state({}, {})
    days = ledger(engine.db, tz)
    battery, solar, weather, dee, well_state = (await _state(engine.ha, BATTERY), await _state(engine.ha, SOLAR),
                                                await _state(engine.ha, WEATHER), await _state(engine.ha, DEE),
                                                await _state(engine.ha, WELLBEING))
    well = wellbeing_from(well_state, now.astimezone(tz))
    meds = {d["name"] for d in (well or {}).get("doses", []) if d.get("name")}
    meetings = []
    for e in engine.agenda.events or []:
        if e.get("all_day") or str(e.get("start", ""))[:10] != today.isoformat():
            continue
        try:
            start, end = (datetime.fromisoformat(str(e.get(k))).astimezone(tz) for k in ("start", "end"))
        except (TypeError, ValueError):
            start = end = None
        meetings.append({"title": e["title"], "at": _time_label(e.get("start"), tz), "until": _time_label(e.get("end"), tz),
                         "ctx": e.get("context"), "now": bool(start and end and start <= now <= end),
                         "past": bool(end and end < now)})
    week_end = today + timedelta(days=6 - today.weekday())
    upcoming = []
    for i in items:
        if i["status"] != "open" or i["today"]:
            continue
        day = i.get("planned_day") or (str(i.get("due") or "")[:10] if not i.get("planned_day") else None)
        if day and today.isoformat() < day <= week_end.isoformat():
            s = streams.get(i.get("primary_stream_id")) or {}
            upcoming.append({"id": i["id"], "title": i["title"], "day": date.fromisoformat(day).strftime("%A"),
                             "ctx": "work" if "work" in (i.get("contexts") or []) else "home", "stream": s.get("name") or ""})
    finished = finished_count(engine.db)
    return {
        "live": True,
        "day": len(days),
        "finished": finished,
        "points": sum(d["total"] for d in days.values()),
        "today_points": days.get(today.isoformat(), {"tasks": 0, "focus": 0, "total": 0}),
        "rules": {"task": IMPORTANCE_POINTS, "small": 1, "focus_minutes": FOCUS_MINUTES_PER_POINT, "caps": {"tasks": TASK_CAP, "focus": FOCUS_CAP, "day": DAY_CAP}},
        "tasks": tasks_for(items, streams, today, tz, meds),
        "wellbeing": well,
        "well_days": wellbeing_days(engine.db, today, well),
        "streamDone": stream_done(engine.db, streams),
        "meetings": meetings[:12],
        "meetings_held": meetings_held(engine.db, today, meetings),
        "upcoming": upcoming[:12],
        "power": {"battery": round(_number(battery)) if _number(battery) is not None else None,
                  "solar": round(_number(solar), 1) if _number(solar) is not None else None, "grid": None},
        "dee": (dee or {}).get("state"),
        "weather": (weather or {}).get("state", "").replace("-", " ").replace("partlycloudy", "partly cloudy").capitalize() or None,
    }


# ----- the valley's own saved data: your layout and your edit notes, by path (e.g. layout/valley, review/notes) -----

START_DOC = "valley/start"
WELL_DOC = "valley/wellbeing-days"


def doc_key(path: str) -> str:
    path = "/".join(p for p in str(path).split("/") if p)
    if not path or len(path) > 80 or not all(c.isalnum() or c in "/-_" for c in path):
        raise ValueError("That isn't a valley document")
    return "game:" + path


def get_doc(db, path: str) -> dict:
    value = db.kv_get(doc_key(path))
    return {"exists": value is not None, "data": value}


def set_doc(db, path: str, data: Any) -> dict:
    if not isinstance(data, dict):
        raise ValueError("A valley document is an object")
    if len(json.dumps(data)) > 2_000_000:
        raise ValueError("That document is too big")
    db.kv_set(doc_key(path), data)
    return {"exists": True}
