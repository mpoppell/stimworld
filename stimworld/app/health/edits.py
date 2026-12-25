"""Health changes (health)
For: every change to the health log made in Stimworld — doses, medicines, their schedule and supply, the check-in, nights and medical records — through Wellbeing's own engine.
Remember: only once Stimworld has the log (owner.py); before that health.db is a copy that the next copy would overwrite."""

from __future__ import annotations

from ..work import ValidationError
from . import view
from .wellbeing import medical

CHECKIN_KINDS = view.CHECKIN_KINDS
MEDICINE_FIELDS = ("dose", "unit", "counted_as", "quantity", "notes")


def person(e) -> str:
    with e.db.connect() as conn:
        row = conn.execute("SELECT id FROM users ORDER BY id LIMIT 1").fetchone()
    if not row:
        raise ValidationError("There's no health log yet")
    return row[0]


def now_text(e) -> str:
    return e.clock().astimezone(e.tz).isoformat(timespec="seconds")


async def answer_dose(e, dose_id: int, verb: str) -> None:
    await e.answer_dose(person(e), dose_id, {"taken": "taken", "skipped": "skip", "skip": "skip", "snooze": "snooze"}.get(verb, verb))


def _medicine(e, uid: str, tracker_id: int) -> dict:
    t = e.db.get_tracker(uid, tracker_id)
    if t["kind"] != "medication":
        raise ValidationError("That isn't a medicine")
    return t


async def log_medicine(e, tracker_id: int, quantity: float | None = None) -> None:
    uid = person(e)
    t = _medicine(e, uid, tracker_id)
    result = e.db.save_checkin(uid, now_text(e), [{"tracker_id": t["id"], "value_num": quantity or t["config"].get("quantity") or 1}],
                               source="stimworld")
    await e.medication_logged(uid, result["saved"])


def refill(e, tracker_id: int, payload: dict) -> None:
    """How many came: "quantity", as Wellbeing names it, or "count"."""
    e.refill(person(e), tracker_id, {**payload, "quantity": payload.get("quantity", payload.get("count"))})


def change_medicine(e, tracker_id: int, payload: dict) -> None:
    uid = person(e)
    t = _medicine(e, uid, tracker_id)
    changes: dict = {}
    if "name" in payload:
        changes["name"] = payload["name"]
    if "group" in payload:
        changes["group_name"] = payload["group"] or None
    if any(k in payload for k in MEDICINE_FIELDS):
        changes["config"] = {**t["config"], **{k: payload[k] for k in MEDICINE_FIELDS if k in payload}}
    if changes:
        e.db.update_tracker(uid, tracker_id, changes)


async def change_schedule(e, tracker_id: int, payload: dict) -> None:
    settings = payload.get("settings")
    if not isinstance(settings, dict):
        raise ValidationError("settings must be an object")
    uid = person(e)
    current = e.get_schedule(uid, tracker_id)["settings"]
    await e.save_schedule(uid, tracker_id, bool(payload.get("enabled", True)), {**current, **settings})


def change_supply(e, tracker_id: int, payload: dict) -> None:
    uid = person(e)
    e.save_supply(uid, tracker_id, {**e.get_supply(uid, tracker_id)["settings"], **payload})


async def answer_checkin(e, key: str, chosen: list) -> None:
    uid = person(e)
    t = next((t for t in e.db.list_trackers(uid) if t["key"] == key and t["kind"] in CHECKIN_KINDS), None)
    if not t:
        raise ValidationError("No such check-in question")
    choices = view._choices(t)
    if not isinstance(chosen, list) or any(c not in choices for c in chosen) or (t["kind"] == "rating" and len(chosen) > 1):
        raise ValidationError(f"{t['name']}: choose from its answers")
    at = now_text(e)
    if not chosen:
        _clear_today(e, uid, t, at[:10])
    elif t["kind"] == "tags":
        e.db.save_checkin(uid, at, [{"tracker_id": t["id"], "value_json": chosen}], source="stimworld")
    else:
        labels, lo = t["config"].get("labels") or [], t["config"].get("min", 1)
        value = lo + labels.index(chosen[0]) if labels else int(chosen[0])
        e.db.save_checkin(uid, at, [{"tracker_id": t["id"], "value_num": value}], source="stimworld")
    await e.checkin_logged(uid)


def _clear_today(e, uid: str, t: dict, day: str) -> None:
    if t["frequency"] == "daily":
        e.db.save_checkin(uid, f"{day}T12:00:00", [{"tracker_id": t["id"], "clear": True}], source="stimworld")
        return
    with e.db.connect() as conn:  # every answer today, so no earlier one shows through
        conn.execute("DELETE FROM entries WHERE tracker_id = ? AND user_id = ? AND day = ?", (t["id"], uid, day))


def set_night(e, night: str, payload: dict) -> None:
    e.set_night(person(e), night, payload.get("start"), payload.get("end"), payload.get("bed"), payload.get("up"))


def remove_night(e, night: str) -> None:
    e.remove_night(person(e), night)


def add_record(e, payload: dict) -> dict:
    with e.db.connect() as conn:
        return medical.create(conn, person(e), payload)


def change_record(e, item_id: int, payload: dict) -> dict:
    with e.db.connect() as conn:
        return medical.update(conn, person(e), item_id, payload)


def remove_record(e, item_id: int) -> None:
    with e.db.connect() as conn:
        medical.delete(conn, person(e), item_id)


def change_settings(e, payload: dict) -> None:
    """Person settings (only those Settings → Health shows), and the sleep goal on the sleep tracker."""
    uid = person(e)
    changes = {k: payload[k] for k in view.SETTINGS if k in payload}
    if changes:
        e.save_person(uid, changes)
    if "sleep_goal" in payload:
        sleep = next((t for t in e.db.list_trackers(uid) if t["kind"] == "sleep"), None)
        if not sleep:
            raise ValidationError("There's no sleep in this log")
        e.db.update_tracker(uid, sleep["id"], {"config": {**sleep["config"], "goal": payload["sleep_goal"]}})
