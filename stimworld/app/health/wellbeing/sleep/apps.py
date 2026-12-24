"""Sleep from apps (sleep)
For: nights from Sleep as Android and from Home Assistant's Life dashboard records.
Remember: these only read what the apps recorded; they never change it."""

from __future__ import annotations

from .phases import JOIN_GAP, LONGEST_NIGHT, PHASE_EVENTS, RECORD_STAGES, SHORTEST_NIGHT_PART, SLEEP_AS_ANDROID_APP, _fill, _sessions, _when, events, smooth


def records_from_life_dashboard(rows: list[dict], apps: tuple[str, ...] = (SLEEP_AS_ANDROID_APP,)) -> list[dict]:
    """Sleep as Android's own record of each night, with the stages the app worked out once
    tracking ended, as Life Dashboard (Health Connect) reports it in the `stages` attribute of
    its Last sleep asleep sensor. Only records from `apps` count. Each: {start, end, phases}."""
    seen: dict[tuple, dict] = {}
    for r in rows:
        a = r.get("attributes") or {}
        source = a.get("source")
        if apps and source and source not in apps:
            continue
        start, end = _when(a.get("start")), _when(a.get("end"))
        if not start or not end or end <= start:
            continue
        stages = []
        for st in a.get("stages") or []:
            if not isinstance(st, dict):
                continue
            phase = RECORD_STAGES.get(str(st.get("stage") or "").lower())
            s, e = _when(st.get("start")), _when(st.get("end"))
            if phase and s and e and e > s:
                stages.append((max(s, start), min(e, end), phase))
        stages = sorted(x for x in stages if x[1] > x[0])
        if not stages:
            continue
        blocks = []
        at = start
        for s, e, phase in stages:
            if s > at:
                blocks.append((at, s, "awake"))  # a gap in the record is time awake
            s = max(s, at)
            if e <= s:
                continue
            if blocks and blocks[-1][2] == phase and blocks[-1][1] == s:
                blocks[-1] = (blocks[-1][0], e, phase)
            else:
                blocks.append((s, e, phase))
            at = e
        if end > at:
            blocks.append((at, end, "awake"))
        seen[(start, end)] = {"start": start, "end": end, "phases": blocks, "record": True}  # a later copy wins
    return sorted(seen.values(), key=lambda x: x["start"])


def nights_from_sleep_as_android(tracking: list[dict], phases: list[dict], tz=None,
                                 records: list[dict] | None = None) -> list[dict]:
    """Each finished night: {start, end, phases: [(start, end, phase)], why}.

    A night is built from Sleep as Android's tracking sessions:
    * Its phases come from Sleep as Android's own record when Life Dashboard has it (`records`,
      see records_from_life_dashboard). Otherwise they're estimated from the live phase events,
      smoothed, and the night says so; the record replaces the estimate when it arrives.
    * Sessions less than JOIN_GAP apart are one night, with the time between them awake. A
      short session counts only as part of a night, so false starts while falling asleep are
      left out, but going back to sleep after the alarm is kept.
    """
    steps = [(t, PHASE_EVENTS[k]) for t, k in events(phases) if k in PHASE_EVENTS]
    parts = _sessions(tracking, phases)
    recs = list(records or [])
    for rec in recs:  # the app's record of a session replaces the live version of it
        parts = [p for p in parts if not (p["start"] < rec["end"] and rec["start"] < p["end"])]
    parts = sorted(parts + recs, key=lambda p: p["start"])

    groups: list[list[dict]] = []
    for p in parts:
        long = p.get("record") or p["end"] - p["start"] >= SHORTEST_NIGHT_PART
        g = groups[-1] if groups else None
        if g and p["start"] - g[-1]["end"] <= JOIN_GAP and p["end"] - g[0]["start"] <= LONGEST_NIGHT:
            g.append(p)
        elif long:
            groups.append([p])
        # else: a short session with no night to belong to (a false start): left out

    local = (lambda d: d.astimezone(tz)) if tz else (lambda d: d)  # noqa: E731
    nights = []
    for g in groups:
        blocks: list[tuple] = []
        why = []
        for i, p in enumerate(g):
            if i:
                if p["start"] > g[i - 1]["end"]:
                    blocks.append((g[i - 1]["end"], p["start"], "awake"))
                why.append({"at": local(p["start"]).isoformat(timespec="minutes"),
                            "what": "Sleep tracking started again: one night with the part before"})
            if p.get("record"):
                part_blocks = p["phases"]
            else:
                part_blocks = smooth(_fill(p["start"], p["end"], steps)["phases"])
                why.append({"at": local(p["start"]).isoformat(timespec="minutes"),
                            "what": "Phases estimated from Sleep as Android's live phases until its own record arrives"})
            if p.get("guessed"):
                why.append({"at": local(p["start"]).isoformat(timespec="minutes"),
                            "what": "First sleep phase. Home Assistant missed the start of tracking, so the night begins here"})
            for b in part_blocks:
                if blocks and blocks[-1][2] == b[2] and blocks[-1][1] == b[0]:
                    blocks[-1] = (blocks[-1][0], b[1], b[2])
                else:
                    blocks.append(tuple(b))
        night = {"start": g[0]["start"], "end": g[-1]["end"], "phases": blocks, "source": "sleep_as_android",
                 "estimated": any(not p.get("record") for p in g)}
        if why:
            night["why"] = sorted(why, key=lambda w: w["at"])
        nights.append(night)
    return nights
