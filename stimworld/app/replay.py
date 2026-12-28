"""Replay (Landfall)
For: a week replayed in the valley: tasks finished at the hour they happened, focus time, slips, builds and supplies by day,
and the summary at the end (done by stream, hours against capacity, what carried over, next week's load).
Remember: each event is placed by its day of the week (0 = Monday) and local hour, for the valley to play in order.
Assigned accounts see only the tasks they can see, and never supplies, builds or anything marked Health; doses never play."""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from typing import Any

from . import game
from .work import ValidationError, monday_of

DEFAULT_CAPACITY = [7.6, 7.6, 7.6, 7.6, 7.6, 0, 0]


def _when(stamp: str | None, tz) -> datetime | None:
    m = game._moment(stamp)
    return m.astimezone(tz) if m else None


def _hour(t: datetime) -> float:
    return round(t.hour + t.minute / 60, 2)


def capacity_minutes(engine) -> list[int]:
    hours = engine.work.settings().get("capacity_hours") or DEFAULT_CAPACITY
    return [round(float(h) * 60) for h in hours]


def _week_of(raw: str | None, today: date) -> date:
    if not raw:
        return monday_of(today)
    try:
        return monday_of(date.fromisoformat(raw))
    except ValueError:
        raise ValidationError("A week is named by a day in it, such as 2026-12-07") from None


def _dose(row) -> bool:
    return row["source"] == "ha_todo" and (row["title"] or "").strip().lower().startswith("take ")


def week_replay(engine, viewer, week: str | None = None) -> dict:
    tz, now = engine.tz, engine.clock().astimezone(engine.tz)
    monday = _week_of(week, now.date())
    days = [monday + timedelta(days=n) for n in range(7)]
    start, end = datetime.combine(monday, datetime.min.time(), tz), datetime.combine(days[-1] + timedelta(days=1), datetime.min.time(), tz)
    everyone = viewer is None or viewer.everything
    seen = None if everyone else viewer.visible(engine)[0]
    streams = {s["id"]: s for s in engine.work.streams(include_archived=True)}

    rows = {r["id"]: r for r in engine.db.all(
        "SELECT i.id, i.title, i.status, i.source, i.importance, i.completed_at, i.planned_day, i.estimate, i.health, "
        "COALESCE(i.primary_stream_id, (SELECT stream_id FROM item_streams s WHERE s.item_id = i.id LIMIT 1)) AS sid FROM items i")}
    ok = lambda r: r is not None and not _dose(r) and (seen is None or r["id"] in seen) and (everyone or not r["health"])

    def about(r) -> dict:
        s = streams.get(r["sid"]) if r["sid"] else None
        return {"id": r["id"], "title": r["title"], "ctx": s["context"] if s and s.get("context") in ("home", "work") else "home", "stream": s["name"] if s else "Other"}

    def place(t: datetime) -> dict:
        return {"day": (t.date() - monday).days, "hour": _hour(t)}

    events: list[dict] = []
    for r in rows.values():
        t = _when(r["completed_at"], tz) if r["status"] == "done" else None
        if t and start <= t < end and ok(r):
            pts = 1 if r["source"] in game.SMALL_SOURCES else game.IMPORTANCE_POINTS.get(r["importance"], 3)
            events.append({"kind": "done", **place(t), **about(r), "points": pts, "importance": r["importance"]})

    logged = [0] * 7
    for e in engine.db.all("SELECT item_id, started_at, ended_at FROM time_entries WHERE ended_at IS NOT NULL"):
        a, b = _when(e["started_at"], tz), _when(e["ended_at"], tz)
        r = rows.get(e["item_id"])
        if not a or not b or b <= a or not (start <= a < end) or (e["item_id"] and not ok(r)) or (not e["item_id"] and not everyone):
            continue
        minutes = round((b - a).total_seconds() / 60)
        logged[(a.date() - monday).days] += minutes
        events.append({"kind": "focus", **place(a), "minutes": minutes, **(about(r) if r else {"ctx": "work", "stream": "Other", "title": "Focus"})})

    slips: set[tuple[int, str]] = set()
    for a in engine.db.all("SELECT at, item_id, data FROM activity WHERE kind = 'replanned' AND at >= ? AND at < ?", (start.isoformat(), (end + timedelta(days=7)).isoformat())):
        d, r = json.loads(a["data"] or "{}"), rows.get(a["item_id"])
        old, new, at = d.get("from"), d.get("to"), _when(a["at"], tz)
        if ok(r) and old and at and (not new or new > old) and old < at.date().isoformat() and monday.isoformat() <= old <= days[-1].isoformat():
            slips.add((r["id"], old))
    today = now.date().isoformat()
    for r in rows.values():
        if r["status"] == "open" and r["planned_day"] and monday.isoformat() <= r["planned_day"] <= days[-1].isoformat() and r["planned_day"] < today and ok(r):
            slips.add((r["id"], r["planned_day"]))
    for rid, old in sorted(slips):
        events.append({"kind": "slipped", "day": (date.fromisoformat(old) - monday).days, "hour": 23.5, **about(rows[rid])})

    if everyone:
        for a in engine.db.all("SELECT at, data FROM activity WHERE kind = 'valley_built' AND at >= ? AND at < ?", (start.isoformat(), end.isoformat())):
            t = _when(a["at"], tz)
            if t:
                events.append({"kind": "built", **place(t), **json.loads(a["data"] or "{}")})
    events.sort(key=lambda e: (e["day"], e["hour"]))

    cap = capacity_minutes(engine)
    ledger = game.ledger(engine.db, tz) if everyone else {}
    done = [e for e in events if e["kind"] == "done"]
    by_stream: dict[str, int] = {}
    for e in done:
        by_stream[e["stream"]] = by_stream.get(e["stream"], 0) + 1
    carried = [about(r) | {"planned_day": r["planned_day"]} for r in rows.values()
               if r["status"] == "open" and any(rid == r["id"] for rid, _ in slips)]
    nxt_days = [monday + timedelta(days=7 + n) for n in range(7)]
    load = {d.isoformat(): 0 for d in nxt_days}
    for r in rows.values():
        if r["status"] == "open" and r["planned_day"] in load and ok(r):
            load[r["planned_day"]] += int(r["estimate"] or 0)
    return {
        "week": monday.isoformat(), "this_week": monday == monday_of(now.date()), "now": place(now) if start <= now < end else None,
        "days": [{"date": d.isoformat(), "supplies": (ledger.get(d.isoformat()) or {}).get("total", 0), "logged_minutes": logged[n], "capacity_minutes": cap[n]}
                 for n, d in enumerate(days)],
        "events": events,
        "summary": {"done": len(done), "by_stream": by_stream, "logged_minutes": sum(logged), "capacity_minutes": sum(cap),
                    "carried": carried, "next_week": [{"date": d, "planned_minutes": m, "capacity_minutes": cap[n]} for n, (d, m) in enumerate(load.items())]},
    }


def built_between(before: Any, after: Any) -> dict | None:
    """What a save of the valley's layout added to the town: new roads, zoned plots and placed items."""
    def parts(doc: Any) -> tuple[set, set, dict]:
        c = (doc or {}).get("city") or {} if isinstance(doc, dict) else {}
        roads = {r.get("id", n) for n, r in enumerate(c.get("roads") or []) if isinstance(r, dict)}
        plots = {(z.get("id"), n) for z in c.get("zones") or [] if isinstance(z, dict) for n, _ in enumerate(z.get("plots") or [])}
        props = {p.get("id"): p.get("kind") for p in c.get("props") or [] if isinstance(p, dict)}
        return roads, plots, props
    r0, z0, p0 = parts(before)
    r1, z1, p1 = parts(after)
    added = {"roads": len(r1 - r0), "plots": len(z1 - z0), "props": [p1[k] for k in p1 if k not in p0][:20]}
    total = added["roads"] + added["plots"] + len(added["props"])
    return {**added, "added": total} if total else None
