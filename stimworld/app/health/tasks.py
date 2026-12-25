"""Health tasks (health)
For: refill and new-script reminders as Health tasks in Stimworld's Home stream: made when a medicine runs low or needs a script, moved when the date changes, ticked off when it's dealt with.
Remember: each connects to its medicine. They're made with source "health" and marked Health at once, so they're never linked to a Home Assistant
to-do list and only Everything accounts see them. One ticked off by hand isn't made again until the need comes back."""

from __future__ import annotations

import logging

from ..db import NotFound
from ..work import ValidationError

KV = "health_tasks"
TITLES = {"refill": "Refill {name}", "script": "See your doctor for a new {name} script"}


def wanted(he) -> dict[str, dict]:
    """What should be on the list now: "tracker:kind" -> title and day."""
    out: dict[str, dict] = {}
    with he.db.connect() as conn:
        users = [r[0] for r in conn.execute("SELECT id FROM users")]
    for uid in users:
        for t in he.db.list_trackers(uid):
            if t["kind"] != "medication":
                continue
            supply = he.get_supply(uid, t["id"])
            if not supply["settings"].get("enabled"):
                continue
            st = supply.get("status") or {}
            kinds = {a["kind"] for a in st.get("alerts") or []}
            if kinds & {"low", "out"}:
                out[f"{t['id']}:refill"] = {"title": TITLES["refill"].format(name=t["name"]),
                                           "day": st.get("refill_from") or st.get("runs_out")}
            if "script" in kinds:
                out[f"{t['id']}:script"] = {"title": TITLES["script"].format(name=t["name"]), "day": st.get("script_by")}
    return out


def sync_health_tasks(work, db, he) -> bool:
    """True when a task was made, moved or ticked off."""
    kept: dict[str, dict] = db.kv_get(KV, {}) or {}
    before = repr(kept)
    want = wanted(he)
    for key, w in want.items():
        rec = kept.get(key)
        if rec is None:
            item = work.create_item({"title": w["title"], "context": "home", "planned_day": w["day"]}, source="health")
            db.run("UPDATE items SET health = 1 WHERE id = ?", (item["id"],))
            kept[key] = {"item": item["id"], "day": w["day"]}
            _connect_medicine(work, item["id"], key)
        elif rec.get("day") != w["day"]:
            row = db.one("SELECT status FROM items WHERE id = ?", (rec["item"],))
            if row and row["status"] == "open":
                work.update_item(rec["item"], {"planned_day": w["day"]})
            rec["day"] = w["day"]
    for key in [k for k in kept if k not in want]:
        try:
            row = db.one("SELECT status FROM items WHERE id = ?", (kept[key]["item"],))
            if row and row["status"] == "open":
                work.complete(kept[key]["item"], by="health")
        except NotFound:
            pass
        del kept[key]
    if repr(kept) == before:
        return False
    db.kv_set(KV, kept)
    return True


def _connect_medicine(work, item_id: int, key: str) -> None:
    """The task connects to its medicine, so its sheet leads there."""
    try:
        work.connections.add("connected", ("task", item_id), ("medicine", int(key.split(":")[0])))
    except (ValueError, LookupError, ValidationError) as err:  # LinkError is a ValidationError
        logging.getLogger("stimworld").info("Couldn't connect a Health task to its medicine: %s", err)


def close_health_tasks(work, db) -> bool:
    """Handed back to Wellbeing: tick off every open Health task, since Wellbeing's own list takes over again."""
    kept: dict[str, dict] = db.kv_get(KV, {}) or {}
    for rec in kept.values():
        row = db.one("SELECT status FROM items WHERE id = ?", (rec["item"],))
        if row and row["status"] == "open":
            work.complete(rec["item"], by="health")
    db.kv_set(KV, None)
    return bool(kept)
