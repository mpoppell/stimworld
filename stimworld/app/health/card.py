"""Health card (health)
For: the little that the Health card on a Home Assistant dashboard shows: the next dose, what's running out, last night, and how many of today's doses are taken.
Remember: Home Assistant names the account looking; only an Everything account gets this (the route checks), and the card shows nothing otherwise."""

from __future__ import annotations

LOW_DAYS = 14  # the same as the Health page's "running low"


def card(health: dict | None) -> dict:
    if not health:
        return {"allowed": True, "next_dose": None, "running_out": [], "last_night": None, "doses": {"taken": 0, "total": 0}}
    names = {m["id"]: m["name"] for m in health["medicines"]}
    waiting = [d for d in health["doses"] if d["status"] in ("due", "later")]
    first = waiting[0] if waiting else None
    nights = health["sleep"]["nights"]
    last = max(nights, key=lambda n: n["night"]) if nights else None
    low = sorted((m for m in health["medicines"] if m["days_left"] is not None and m["days_left"] < LOW_DAYS),
                 key=lambda m: m["days_left"])
    return {
        "allowed": True,
        "next_dose": {"name": names.get(first["medicine_id"], "Medicine"), "time": first["time"], "amount": first["amount"]} if first else None,
        "running_out": [{"name": m["name"], "days_left": m["days_left"], "runs_out": m["runs_out"]} for m in low],
        "last_night": {"night": last["night"], "asleep_min": last["asleep_min"], "goal_min": health["sleep"]["goal_min"]} if last else None,
        "doses": {"taken": sum(d["status"] == "taken" for d in health["doses"]),
                  "total": sum(d["status"] != "skipped" for d in health["doses"])},
    }
