"""Sleep phases (sleep)
For: sleep phases and events, joining and smoothing a night's parts, trimming and summing a night.
Remember: a night is a list of [start, end, phase]; ASLEEP is the phase for asleep without stages."""

from __future__ import annotations

from datetime import datetime
from datetime import timedelta


PHASES = ("awake", "rem", "light", "deep")


ASLEEP = "asleep"  # asleep, stage unknown (Android, or an estimate)


PHASE_EVENTS = {"awake": "awake", "rem": "rem", "light_sleep": "light", "deep_sleep": "deep", "not_awake": "light"}


def _when(value) -> datetime | None:
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else None


def events(rows: list[dict]) -> list[tuple[datetime, str]]:
    """(time, event type) from an event entity's history. Restarts re-record the last event,
    so the same event can appear more than once: keep each one once."""
    seen: dict[datetime, str] = {}
    for r in rows:
        when = _when(r.get("state"))
        kind = (r.get("attributes") or {}).get("event_type")
        if when and kind:
            seen[when] = kind
    return sorted(seen.items())


# How Sleep as Android sessions become nights. Tracking is often stopped and started again in one
# night: false starts while falling asleep, getting up for a bit, or going back to sleep after
# the alarm (which Home Assistant can restart). Parts close together are one night.
SHORTEST_NIGHT_PART = timedelta(minutes=30)  # a session this long can be a night on its own


SHORTEST_PART = timedelta(minutes=10)        # shorter than this is never kept


JOIN_GAP = timedelta(hours=2)                # parts closer than this are one night


LONGEST_NIGHT = timedelta(hours=16)


SMOOTHING = timedelta(minutes=5)             # live phases shorter than this are folded into their neighbours


# Life Dashboard's names for Health Connect stages -> ours. Unknown stages are left out.
RECORD_STAGES = {"awake": "awake", "out_of_bed": "awake", "light": "light", "deep": "deep", "rem": "rem",
                 "sleeping": ASLEEP}


SLEEP_AS_ANDROID_APP = "com.urbandroid.sleep"


def _sessions(tracking: list[dict], phases: list[dict]) -> list[dict]:
    """Each finished tracking session: {start, end, guessed}. A session shorter than SHORTEST_PART
    is left out.

    Two things Home Assistant's record doesn't always get right, handled here:
    * A second "started" while a session is already running (Sleep as Android restarting its own
      tracking) isn't a new session: if phases were still coming in, it started at the first.
    * A "stopped" with no "started" (Home Assistant was restarting when tracking began): the
      session starts at the first sleep phase after the last one ended, if there are phases.
    """
    marks = events(tracking)
    phase_times = [t for t, k in events(phases) if k in PHASE_EVENTS]
    out = []
    start = None
    start_guessed = False
    last_end = None
    for t, kind in marks:
        if kind == "started":
            if start and any(start <= p < t for p in phase_times):
                continue  # already tracking: keep the first start
            start, start_guessed = t, False
        elif kind == "stopped":
            if start is None and last_end is not None:
                # no start seen: begin at the first phase since the previous session ended. Only when
                # that end is in view, so a night cut off by the start of the history isn't guessed.
                first = next((p for p in phase_times if last_end < p < t and t - p <= LONGEST_NIGHT), None)
                if first:
                    start, start_guessed = first, True
            if start and t - start >= SHORTEST_PART:
                out.append({"start": start, "end": t, "guessed": start_guessed})
            last_end = t
            start, start_guessed = None, False
    return out


def smooth(blocks: list[tuple[datetime, datetime, str]], shortest: timedelta = SMOOTHING) -> list[tuple[datetime, datetime, str]]:
    """Sleep as Android's live phases flicker: "deep" for two minutes, "light" for one. The app
    redraws the night from all of it once tracking ends; this is an approximation of that. Any
    phase shorter than `shortest` goes to the phase before it (or after it, at the very start),
    shortest first, and neighbours in the same phase are joined."""
    out = [list(b) for b in blocks]
    while len(out) > 1:
        i = min(range(len(out)), key=lambda k: out[k][1] - out[k][0])
        if out[i][1] - out[i][0] >= shortest:
            break
        if i > 0:
            out[i - 1][1] = out[i][1]
        else:
            out[1][0] = out[0][0]
        del out[i]
        joined = []
        for b in out:
            if joined and joined[-1][2] == b[2]:
                joined[-1][1] = b[1]
            else:
                joined.append(b)
        out = joined
    return [tuple(b) for b in out]


def _fill(start: datetime, end: datetime, steps: list[tuple[datetime, str]]) -> dict:
    inside = [(t, p) for t, p in steps if start <= t < end]
    blocks = []
    current, since = "awake", start  # until the first phase: still falling asleep
    for t, p in inside:
        if p == current:
            continue
        if t > since:
            blocks.append((since, t, current))
        current, since = p, t
    if end > since:
        blocks.append((since, end, current))
    return {"start": start, "end": end, "phases": blocks, "source": "sleep_as_android"}


def nights_from_segments(rows: list[dict]) -> list[dict]:
    """Android's sleep segments: the attributes hold start and end in milliseconds."""
    seen = {}
    for r in rows:
        a = r.get("attributes") or {}
        if a.get("status") not in (None, "successful") or not a.get("start") or not a.get("end"):
            continue
        try:
            from datetime import timezone
            s = datetime.fromtimestamp(int(a["start"]) / 1000, tz=timezone.utc)
            e = datetime.fromtimestamp(int(a["end"]) / 1000, tz=timezone.utc)
        except (TypeError, ValueError, OSError):
            continue
        if e - s >= timedelta(hours=1):
            seen[s] = e
    return [{"start": s, "end": e, "phases": [(s, e, ASLEEP)], "source": "android"} for s, e in sorted(seen.items())]


def trim(night: dict, start: datetime, end: datetime) -> dict:
    """The night between start and end only: what's outside isn't counted, and the phases inside
    stay exactly as they were (cut at the new ends)."""
    s, e = max(start, night["start"]), min(end, night["end"])
    phases = [(max(a, s), min(b, e), p) for a, b, p in night["phases"] if min(b, e) > max(a, s)]
    return {**night, "start": s, "end": e, "phases": phases}


def summary(night: dict, tz) -> dict:
    """What the sleep screen shows for one night. Minutes throughout."""
    totals = {p: 0.0 for p in (*PHASES, ASLEEP)}
    for s, e, p in night["phases"]:
        totals[p if p in totals else ASLEEP] += (e - s).total_seconds() / 60
    in_bed = (night["end"] - night["start"]).total_seconds() / 60
    asleep = in_bed - totals["awake"]
    first = next((s for s, _, p in night["phases"] if p != "awake"), None)
    local = lambda d: d.astimezone(tz)  # noqa: E731
    return {
        "night": local(night["end"]).date().isoformat(),  # the morning you woke up
        "start": local(night["start"]).isoformat(timespec="minutes"),
        "end": local(night["end"]).isoformat(timespec="minutes"),
        "in_bed": round(in_bed),
        "asleep": round(asleep),
        "fell_asleep_after": round((first - night["start"]).total_seconds() / 60) if first else None,
        "totals": {p: round(v) for p, v in totals.items() if p in PHASES or v},
        "has_phases": night.get("source") == "sleep_as_android",
        "phases": [{"start": local(s).isoformat(timespec="minutes"), "end": local(e).isoformat(timespec="minutes"),
                    "phase": p} for s, e, p in night["phases"]],
        "source": night.get("source"),
        "why": night.get("why") or [],
    }
