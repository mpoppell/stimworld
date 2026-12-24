"""Defaults (schedule)
For: the defaults for a person's settings and a medicine's schedule, and merging saved settings over them.
Remember: a new setting needs a default here, or it's dropped when saved."""

from __future__ import annotations

from copy import deepcopy
import re
from ..trackers import ValidationError


TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


# How hard to nag. 'every' is minutes between repeats, 'repeats' is how many
# repeats after the first reminder (None = keep going until the latest time or end of day).
NAG_PRESETS = {
    "once": {"every": None, "repeats": 0},
    "gently": {"every": 30, "repeats": 4},
    "firmly": {"every": 10, "repeats": 6},
}


PERSON_DEFAULTS = {
    # Where reminders go: notify services ("mobile_app_s26u", "telegram_me"), notify entities
    # ("notify.my_phone") or "persistent_notification" (the bell in Home Assistant's sidebar).
    "devices": [],
    "group_doses": True,        # one notification for medications due at the same time
    "undo": True,               # show "Undo" for a minute after answering
    "swipe_away": False,        # False = reminders stay until answered
    "snooze_minutes": 15,
    "quiet": {"enabled": False, "start": "22:00", "end": "07:00"},
    "speakers": [],             # media_player entities for announcements
    "tts_entity": None,         # e.g. tts.home_assistant_cloud
    "announce_only_home": True,
    "person_entity": None,      # None = find the person linked to this HA user
    "todo_list": None,          # a Home Assistant to-do list for refills and new scripts (todo.health)
    "todo_doses": True,         # and medication doses as they come due ("Take X (8am)")
    "paused_until": None,       # ISO date-time: no notifications or announcements until then
    # Reminders to fill in a check-in (mood, symptoms and so on).
    "checkins": {
        "enabled": False,
        "times": ["09:00", "20:00"],
        "days": {"mode": "daily", "weekdays": [0, 1, 2, 3, 4, 5, 6], "every": 2, "start": None},
        "nag": "once",          # once | gently | firmly | custom, as for medications
        "nag_every": 30,
        "nag_repeats": 1,
        "buttons": "mood",      # mood: Good / Okay / Bad log your mood | snooze: Snooze / Not now
        "skip_if_recent": 60,   # no reminder if you checked in within this many minutes
        "expire_after": 180,    # take the reminder away after this many minutes
    },
    "checkins_from": None,      # set by the app when check-in times change
    # Reminders to drink water when none has been logged for a while.
    # The Check-in dashboard: section order and hidden sections.
    "dashboard": {"sections": []},
    # Medication groups you can log in one tap, e.g. Morning: Vyvanse + Magnesium.
    "med_groups": [],
    "hydration": {
        "enabled": False,
        "tracker_id": None,     # None = the tracker called Water
        "every": 120,           # remind if nothing logged for this many minutes
        "start": "09:00",
        "end": "21:00",
        "days": {"mode": "daily", "weekdays": [0, 1, 2, 3, 4, 5, 6], "every": 2, "start": None},
        "amount": 250,          # for trackers measured as an amount (ml): how much one tap adds
    },
    # How the app knows you're up, for medications due "when I wake up".
    "wake": {
        "entity": None,         # binary_sensor that's on while the phone charges; None = the one Sleep uses
        "earliest": "04:00",    # coming off the charger before this doesn't count
        "min_hours": 3,         # ...and only after charging at least this long (a night, not a top-up)
        "fallback": "10:00",    # remind anyway at this time if no wake-up was seen (None = don't)
    },
}


SCHEDULE_DEFAULTS = {
    "mode": "times",            # times: at set clock times | after: timed from another dose | wake: when you wake up
    "times": ["08:00"],
    # How many to take at each time, when it isn't the usual number, e.g. {"19:00": 0.5}.
    "amounts": {},
    "days": {"mode": "daily", "weekdays": [0, 1, 2, 3, 4, 5, 6], "every": 2, "start": None},
    "nag": "firmly",            # once | gently | firmly | custom
    "nag_every": 10,            # custom only: minutes between repeats
    "nag_repeats": 6,           # custom only: repeats after the first (null = until latest time)
    "hard_to_miss": False,      # escalate after a few unanswered reminders
    "hard_after": 3,            # escalate from this reminder onwards
    "alarm_sound": True,        # escalation rings as an alarm (through Do Not Disturb)
    "announce": False,          # escalation is also announced on speakers
    "latest_time": None,        # after this, stop nagging and ask "skip or take anyway?"
    "early_window": 180,        # a dose logged up to this many minutes early counts
    "linked_entity": None,      # input_boolean kept in sync with "taken"
    "linked_time_entity": None, # input_datetime set to the time it was taken
    # mode "after": each rule says "remind me <minutes> after I take <tracker_id>".
    # The tracker can be this medication itself, which makes a chain (Dex every 3 hours).
    "after": [],
    "max_per_day": 3,           # mode "after": stop the chain after this many reminders a day (null = no limit)
    "wake_after": 0,            # mode "wake": minutes after waking up
    # Only on days when a Home Assistant number is high enough, e.g. pollen at or above 3.
    # {"entity_id": "sensor.pollen", "at_least": 3 or "input_number.pollen_alert"}
    "only_when": None,
}


def _merge(defaults: dict, saved: dict | None) -> dict:
    out = deepcopy(defaults)
    for k, v in (saved or {}).items():
        if k in out and isinstance(out[k], dict) and isinstance(v, dict):
            out[k] = {**out[k], **v}
        elif k in out:
            out[k] = v
    return out


def _time(value, label: str) -> str:
    if not isinstance(value, str) or not TIME_RE.match(value):
        raise ValidationError(f"{label} must be a time like 07:30")
    return value


def _entity(value, domain: str, label: str) -> str | None:
    if value in (None, ""):
        return None
    if not isinstance(value, str) or not re.match(rf"^{domain}\.[a-z0-9_]+$", value):
        raise ValidationError(f"{label} must be a {domain} entity")
    return value


def person_settings(saved: dict | None) -> dict:
    return _merge(PERSON_DEFAULTS, saved)


def schedule_settings(saved: dict | None) -> dict:
    return _merge(SCHEDULE_DEFAULTS, saved)
