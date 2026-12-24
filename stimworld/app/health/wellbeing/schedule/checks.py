"""Checking settings (schedule)
For: checking and tidying a person's settings and a medicine's schedule before they're saved.
Remember: each normalise_ function refuses a wrong value with a ValidationError rather than guessing."""

from __future__ import annotations

from datetime import date
from datetime import datetime
import re
from ..trackers import ValidationError
from .defaults import PERSON_DEFAULTS, SCHEDULE_DEFAULTS, TIME_RE, _entity, _time, person_settings, schedule_settings
from .timing import describe_time


def normalise_person_settings(data: dict) -> dict:
    s = person_settings(data)
    devices = s["devices"]
    if not isinstance(devices, list) or not all(
        isinstance(d, str) and re.match(r"^(notify\.)?[a-z0-9_]+$", d) for d in devices
    ):
        raise ValidationError("Choose where to send reminders from the list")
    s["devices"] = list(dict.fromkeys(devices))
    for key in ("group_doses", "undo", "swipe_away", "announce_only_home", "todo_doses"):
        s[key] = bool(s[key])
    try:
        snooze = int(s["snooze_minutes"])
    except (TypeError, ValueError):
        raise ValidationError("Snooze must be a number of minutes") from None
    if not 1 <= snooze <= 240:
        raise ValidationError("Snooze must be 1–240 minutes")
    s["snooze_minutes"] = snooze
    q = s["quiet"]
    s["quiet"] = {
        "enabled": bool(q.get("enabled")),
        "start": _time(q.get("start"), "Quiet hours start"),
        "end": _time(q.get("end"), "Quiet hours end"),
    }
    speakers = s["speakers"]
    if not isinstance(speakers, list):
        raise ValidationError("Choose speakers from the list")
    s["speakers"] = [_entity(x, "media_player", "Speaker") for x in speakers if x]
    s["tts_entity"] = _entity(s["tts_entity"], "tts", "Voice")
    s["person_entity"] = _entity(s["person_entity"], "person", "Person")
    s["todo_list"] = _entity(s["todo_list"], "todo", "To-do list")
    if s["paused_until"] in (None, ""):
        s["paused_until"] = None
    else:
        try:
            until = datetime.fromisoformat(str(s["paused_until"]))
        except ValueError:
            raise ValidationError("Pause until must be a date and time") from None
        if until.tzinfo is None:
            raise ValidationError("Pause until must include a UTC offset")
        s["paused_until"] = until.isoformat(timespec="seconds")
    s["checkins"] = normalise_checkins(s["checkins"])
    s["hydration"] = normalise_hydration(s["hydration"])
    s["dashboard"] = normalise_dashboard(s["dashboard"])
    s["wake"] = normalise_wake(s["wake"])
    s["med_groups"] = normalise_med_groups(s["med_groups"])
    return s


def _days(d) -> dict:
    if not isinstance(d, dict):
        raise ValidationError("Choose which days")
    mode = d.get("mode")
    if mode not in ("daily", "weekdays", "interval"):
        raise ValidationError("Choose which days")
    weekdays = d.get("weekdays") or []
    if mode == "weekdays":
        if not weekdays or not all(isinstance(w, int) and 0 <= w <= 6 for w in weekdays):
            raise ValidationError("Choose at least one day")
    every = d.get("every") or 2
    start = d.get("start")
    if mode == "interval":
        try:
            every = int(every)
        except (TypeError, ValueError):
            raise ValidationError("Every how many days?") from None
        if not 2 <= every <= 60:
            raise ValidationError("Every 2–60 days")
        try:
            start = date.fromisoformat(start).isoformat()
        except (TypeError, ValueError):
            raise ValidationError("Choose the first day") from None
    return {
        "mode": mode,
        "weekdays": sorted(set(weekdays)) if weekdays else [0, 1, 2, 3, 4, 5, 6],
        "every": int(every),
        "start": start,
    }


def _times(times) -> list[str]:
    if not isinstance(times, list) or not times:
        raise ValidationError("Add at least one time")
    out = sorted(set(_time(t, "Reminder time") for t in times))
    if len(out) > 12:
        raise ValidationError("Up to 12 times a day")
    return out


def _nag(s: dict) -> None:
    if s["nag"] not in ("once", "gently", "firmly", "custom"):
        raise ValidationError("Choose what happens if you don't answer")
    try:
        s["nag_every"] = int(s["nag_every"])
    except (TypeError, ValueError):
        raise ValidationError("Remind again every how many minutes?") from None
    if not 1 <= s["nag_every"] <= 240:
        raise ValidationError("Remind again every 1–240 minutes")
    if s["nag_repeats"] not in (None, ""):
        try:
            s["nag_repeats"] = int(s["nag_repeats"])
        except (TypeError, ValueError):
            raise ValidationError("How many more times?") from None
        if not 0 <= s["nag_repeats"] <= 50:
            raise ValidationError("Up to 50 more times")
    else:
        s["nag_repeats"] = None


def normalise_checkins(data: dict | None) -> dict:
    s = {**PERSON_DEFAULTS["checkins"], **(data or {})}
    s["enabled"] = bool(s["enabled"])
    s["times"] = _times(s["times"])
    s["days"] = _days({**PERSON_DEFAULTS["checkins"]["days"], **(s["days"] or {})})
    _nag(s)
    if s["buttons"] not in ("mood", "snooze"):
        raise ValidationError("Choose which buttons to show")
    for key, lo, hi, label in (("skip_if_recent", 0, 720, "Skip if checked in within"),
                               ("expire_after", 15, 1440, "Remove the reminder after")):
        try:
            s[key] = int(s[key])
        except (TypeError, ValueError):
            raise ValidationError(f"{label}: choose a number of minutes") from None
        if not lo <= s[key] <= hi:
            raise ValidationError(f"{label}: {lo}–{hi} minutes")
    return {k: s[k] for k in PERSON_DEFAULTS["checkins"]}


def normalise_hydration(data: dict | None) -> dict:
    s = {**PERSON_DEFAULTS["hydration"], **(data or {})}
    s["enabled"] = bool(s["enabled"])
    if s["tracker_id"] in (None, ""):
        s["tracker_id"] = None
    else:
        try:
            s["tracker_id"] = int(s["tracker_id"])
        except (TypeError, ValueError):
            raise ValidationError("Choose what to count as water") from None
    try:
        s["every"] = int(s["every"])
    except (TypeError, ValueError):
        raise ValidationError("Remind after how long?") from None
    if not 15 <= s["every"] <= 720:
        raise ValidationError("Remind after 15 minutes to 12 hours")
    s["start"] = _time(s["start"], "Start time")
    s["end"] = _time(s["end"], "End time")
    if s["end"] <= s["start"]:
        raise ValidationError("The end time must be after the start time")
    s["days"] = _days({**PERSON_DEFAULTS["hydration"]["days"], **(s["days"] or {})})
    try:
        s["amount"] = int(s["amount"])
    except (TypeError, ValueError):
        raise ValidationError("How much is one drink?") from None
    if not 1 <= s["amount"] <= 5000:
        raise ValidationError("One drink must be 1–5000")
    return {k: s[k] for k in PERSON_DEFAULTS["hydration"]}


def normalise_wake(data: dict | None) -> dict:
    w = {**PERSON_DEFAULTS["wake"], **(data or {})}
    w["entity"] = _entity(w["entity"], "binary_sensor", "Charging sensor")
    w["earliest"] = _time(w["earliest"], "Earliest wake-up")
    try:
        w["min_hours"] = float(w["min_hours"])
    except (TypeError, ValueError):
        raise ValidationError("Charging for how many hours?") from None
    if not 0.5 <= w["min_hours"] <= 12:
        raise ValidationError("Charging for 0.5 to 12 hours")
    if w["min_hours"] == int(w["min_hours"]):
        w["min_hours"] = int(w["min_hours"])
    w["fallback"] = _time(w["fallback"], "Remind anyway at") if w["fallback"] else None
    if w["fallback"] and w["fallback"] <= w["earliest"]:
        raise ValidationError("'Remind anyway at' must be after the earliest wake-up")
    return {k: w[k] for k in PERSON_DEFAULTS["wake"]}


THRESHOLD_ENTITY = re.compile(r"^(input_number|number|sensor)\.[a-z0-9_]+$")


def normalise_only_when(data) -> dict | None:
    if data in (None, "", {}):
        return None
    if not isinstance(data, dict):
        raise ValidationError("Choose what to check")
    entity = data.get("entity_id")
    if entity in (None, ""):
        return None
    if not isinstance(entity, str) or not re.match(r"^(sensor|input_number|number|binary_sensor)\.[a-z0-9_]+$", entity):
        raise ValidationError("Choose a sensor or number to check")
    at_least = data.get("at_least")
    if isinstance(at_least, str) and THRESHOLD_ENTITY.match(at_least):
        pass
    else:
        try:
            at_least = float(at_least)
        except (TypeError, ValueError):
            raise ValidationError("Only on days when it's at least what?") from None
        at_least = int(at_least) if at_least == int(at_least) else at_least
    return {"entity_id": entity, "at_least": at_least}


def normalise_dashboard(data) -> dict:
    sections = (data or {}).get("sections") if isinstance(data, dict) else None
    out, seen = [], set()
    for sec in sections or []:
        if not isinstance(sec, dict):
            raise ValidationError("Sections must be objects")
        name = str(sec.get("name") or "").strip()[:40]
        if not name or name in seen:
            continue
        seen.add(name)
        out.append({"name": name, "hidden": bool(sec.get("hidden"))})
    if len(out) > 50:
        raise ValidationError("Up to 50 sections")
    return {"sections": out}


def normalise_med_groups(groups) -> list[dict]:
    import uuid

    if not isinstance(groups, list):
        raise ValidationError("Groups must be a list")
    if len(groups) > 20:
        raise ValidationError("Up to 20 groups")
    out = []
    for g in groups:
        if not isinstance(g, dict):
            raise ValidationError("Each group must be an object")
        name = str(g.get("name") or "").strip()[:30]
        if not name:
            raise ValidationError("Give the group a name")
        items = []
        for it in g.get("items") or []:
            try:
                tid = int(it.get("tracker_id"))
                qty = float(it.get("quantity", 1))
            except (TypeError, ValueError, AttributeError):
                raise ValidationError(f"{name}: choose medications and amounts") from None
            if not 0 < qty <= 100:
                raise ValidationError(f"{name}: amounts must be more than 0")
            items.append({"tracker_id": tid, "quantity": int(qty) if qty == int(qty) else qty})
        if not items:
            raise ValidationError(f"{name}: add at least one medication")
        gid = str(g.get("id") or uuid.uuid4().hex[:8])[:16]
        out.append({"id": gid, "name": name, "items": items})
    return out


def _amount(value, label: str) -> float | int:
    try:
        v = float(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{label}: how many to take must be a number") from None
    if not 0 < v <= 100:
        raise ValidationError(f"{label}: how many to take must be more than 0")
    v = round(v, 3)
    return int(v) if v == int(v) else v


def _split_times(times, amounts) -> tuple[list, dict]:
    """Times may be "19:00" or {"time": "19:00", "quantity": 0.5}; amounts may also come separately."""
    if not isinstance(amounts, dict):
        raise ValidationError("Amounts must be an object")
    amounts = dict(amounts)
    plain = []
    if isinstance(times, list):
        for t in times:
            if isinstance(t, dict):
                plain.append(t.get("time"))
                if t.get("quantity") not in (None, ""):
                    amounts[t.get("time")] = t["quantity"]
            else:
                plain.append(t)
    else:
        plain = times
    return plain, amounts


def normalise_schedule(data: dict) -> dict:
    s = schedule_settings(data)
    if s["mode"] not in ("times", "after", "wake"):
        raise ValidationError("Choose set times, after another dose, or when you wake up")
    times, amounts = _split_times(s["times"], s["amounts"] or {})
    if s["mode"] == "times":
        if isinstance(times, list) and len(set(times)) != len(times):
            raise ValidationError("Each time can only be used once")
        s["times"] = _times(times)
    elif not isinstance(times, list) or not all(isinstance(t, str) and TIME_RE.match(t) for t in times):
        s["times"] = list(SCHEDULE_DEFAULTS["times"])
    else:
        s["times"] = sorted(set(times))
    s["amounts"] = {
        t: _amount(q, describe_time(t)) for t, q in amounts.items() if t in s["times"] and q not in (None, "")
    }

    rules = s["after"]
    if not isinstance(rules, list):
        raise ValidationError("Add when to remind you")
    clean_rules = []
    for r in rules:
        if not isinstance(r, dict):
            raise ValidationError("Add when to remind you")
        try:
            tid = int(r.get("tracker_id"))
            minutes = int(r.get("minutes"))
        except (TypeError, ValueError):
            raise ValidationError("Each rule needs a medication and a number of hours") from None
        if not 1 <= minutes <= 24 * 60:
            raise ValidationError("Choose between a few minutes and 24 hours")
        if any(c["tracker_id"] == tid for c in clean_rules):
            raise ValidationError("Each medication can only be used once")
        clean_rules.append({"tracker_id": tid, "minutes": minutes})
    if s["mode"] == "after" and not clean_rules:
        raise ValidationError("Add at least one medication to time it from")
    if len(clean_rules) > 5:
        raise ValidationError("Up to 5 rules")
    s["after"] = clean_rules
    if s["max_per_day"] not in (None, ""):
        try:
            s["max_per_day"] = int(s["max_per_day"])
        except (TypeError, ValueError):
            raise ValidationError("At most how many a day?") from None
        if not 1 <= s["max_per_day"] <= 24:
            raise ValidationError("At most 1–24 a day")
    else:
        s["max_per_day"] = None

    s["days"] = _days(s["days"])
    try:
        s["wake_after"] = int(s["wake_after"] or 0)
    except (TypeError, ValueError):
        raise ValidationError("How long after waking up?") from None
    if not 0 <= s["wake_after"] <= 240:
        raise ValidationError("Up to 4 hours after waking up")
    s["only_when"] = normalise_only_when(s["only_when"])

    _nag(s)

    for key in ("hard_to_miss", "alarm_sound", "announce"):
        s[key] = bool(s[key])
    try:
        s["hard_after"] = int(s["hard_after"])
    except (TypeError, ValueError):
        raise ValidationError("Escalate after how many reminders?") from None
    if not 1 <= s["hard_after"] <= 20:
        raise ValidationError("Escalate after 1–20 reminders")

    s["latest_time"] = _time(s["latest_time"], "Latest time") if s["latest_time"] else None
    if s["mode"] == "times" and s["latest_time"] and s["latest_time"] <= s["times"][0]:
        raise ValidationError("The latest time must be after the first reminder")
    try:
        s["early_window"] = int(s["early_window"])
    except (TypeError, ValueError):
        raise ValidationError("Early window must be minutes") from None
    if not 0 <= s["early_window"] <= 720:
        raise ValidationError("Early window must be 0–720 minutes")
    s["linked_entity"] = _entity(s["linked_entity"], "input_boolean", "Linked toggle")
    s["linked_time_entity"] = _entity(s["linked_time_entity"], "input_datetime", "Linked time")
    return s
