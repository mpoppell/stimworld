"""What the Health pages show, worked out by Wellbeing's own logic from the copy in health.db."""

import asyncio
import sqlite3
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from app.health.view import health_view
from app.health.wellbeing import medical
from app.health.wellbeing.db import Database
from app.health.wellbeing.engine import Engine

TZ = ZoneInfo("Australia/Melbourne")
NOW = datetime(2026, 12, 25, 1, 0, tzinfo=timezone.utc)  # noon in Melbourne


def wellbeing(tmp_path):
    """A health.db as Wellbeing would leave it: one person, a medicine with a supply and a schedule, nights, a check-in."""
    db = Database(tmp_path / "health.db")
    db.migrate()
    db.touch_user("u-pops", "pops", "Pops")
    e = Engine(db, None, TZ, clock=lambda: NOW)
    med = db.create_tracker("u-pops", {"kind": "medication", "name": "Morning tablet",
                                       "config": {"dose": 50, "unit": "mg", "counted_as": "tablet"}})
    asyncio.run(e.save_schedule("u-pops", med["id"], True, {"times": ["08:00", "20:00"]}))
    e.save_supply("u-pops", med["id"], {"enabled": True, "count": 9, "per_day": 2, "repeats": 1,
                                        "prescribed": "2026-06-01"})
    for night, bed, up in (("2026-12-24", "2026-12-23T22:30+11:00", "2026-12-24T06:30+11:00"),
                           ("2026-12-25", "2026-12-24T23:30+11:00", "2026-12-25T06:00+11:00")):
        e.set_night("u-pops", night, bed, up, None, None)
    mood = next(t for t in db.list_trackers("u-pops") if t["key"] == "mood")
    db.save_checkin("u-pops", "2026-12-25T09:00:00+11:00", [{"tracker_id": mood["id"], "value_num": 7}])
    with db.connect() as conn:
        e._generate(conn, NOW)
        medical.create(conn, "u-pops", {"kind": "allergy", "title": "Penicillin", "status": "active"})
    return db, med


def test_no_copy_means_no_health(tmp_path):
    assert health_view(tmp_path / "health.db", TZ, NOW) is None


def test_sleep_shows_each_night_with_its_length_and_the_goal(tmp_path):
    wellbeing(tmp_path)
    sleep = health_view(tmp_path / "health.db", TZ, NOW)["sleep"]
    assert sleep["goal_min"] == 480
    assert [(n["night"], n["asleep_min"], n["source"]) for n in sleep["nights"]] == [
        ("2026-12-24", 480, "you"), ("2026-12-25", 390, "you")]
    assert sleep["usual_bed"] == "11pm" and sleep["usual_up"] == "6:15am"


def test_a_medicine_shows_its_strength_schedule_and_supply(tmp_path):
    _, med = wellbeing(tmp_path)
    m = health_view(tmp_path / "health.db", TZ, NOW)["medicines"][0]
    assert (m["id"], m["name"], m["strength"], m["schedule"]) == (med["id"], "Morning tablet", "50 mg", "8am and 8pm every day")
    assert (m["left"], m["counted_as"], m["days_left"], m["runs_out"]) == (9, "tablet", 4, "2026-12-29")
    assert m["details"]["schedule"]["times"] == ["08:00", "20:00"]
    assert m["details"]["supply"]["count"] == 9 and m["details"]["unit"] == "mg"


def test_todays_doses_show_what_is_still_to_come(tmp_path):
    _, med = wellbeing(tmp_path)
    doses = health_view(tmp_path / "health.db", TZ, NOW)["doses"]
    # reminders began at noon, so today has only the 8pm dose, still to come
    assert [(d["medicine_id"], d["time"], d["amount"], d["status"]) for d in doses] == [(med["id"], "8pm", "50 mg", "later")]


def test_check_in_asks_how_you_feel_with_todays_answers(tmp_path):
    wellbeing(tmp_path)
    questions = health_view(tmp_path / "health.db", TZ, NOW)["checkin"]["questions"]
    mood = questions[0]
    assert (mood["name"], mood["chosen"], mood["many"]) == ("Mood", ["Fine"], False)
    assert any(q["many"] for q in questions)  # emotions: pick any


def test_records_and_history_are_included(tmp_path):
    wellbeing(tmp_path)
    view = health_view(tmp_path / "health.db", TZ, NOW)
    assert [(r["kind"], r["title"]) for r in view["records"]] == [("allergy", "Penicillin")]
    assert {"time": "6am", "name": "Sleep", "value": "6 h 30 min"} in view["history"][0]["entries"]
    today = view["history"][0]
    assert today["day"] == "2026-12-25" and {"time": "9am", "name": "Mood", "value": "Fine"} in today["entries"]


def test_the_copy_is_only_read(tmp_path):
    wellbeing(tmp_path)
    before = sqlite3.connect(tmp_path / "health.db").execute("SELECT COUNT(*) FROM doses").fetchone()
    health_view(tmp_path / "health.db", TZ, NOW)
    assert sqlite3.connect(tmp_path / "health.db").execute("SELECT COUNT(*) FROM doses").fetchone() == before


def _dose_row(db, med, day, time, status, resolved=None):
    with db.connect() as conn:
        conn.execute("INSERT INTO doses (user_id, tracker_id, due_at, local_day, local_time, status, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                     ("u-pops", med["id"], f"{day}T{time}:00+11:00", day, time, status, resolved))


def test_dose_days_cover_the_past_and_today(tmp_path):
    db, med = wellbeing(tmp_path)
    _dose_row(db, med, "2026-12-24", "08:00", "taken", "2026-12-24T08:12:00+11:00")
    _dose_row(db, med, "2026-12-24", "20:00", "skipped", "2026-12-24T20:30:00+11:00")
    days = health_view(tmp_path / "health.db", TZ, NOW)["dose_days"]
    assert [(d["medicine_id"], d["day"], d["time"], d["status"]) for d in days] == [
        (med["id"], "2026-12-24", "08:00", "taken"), (med["id"], "2026-12-24", "20:00", "skipped"), (med["id"], "2026-12-25", "20:00", "later")]
    assert days[0]["taken_at"].startswith("2026-12-24T08:12") and days[1]["taken_at"] is None


def test_a_cancelled_dose_is_left_out(tmp_path):
    db, med = wellbeing(tmp_path)
    _dose_row(db, med, "2026-12-24", "08:00", "cancelled", "2026-12-24T07:00:00+11:00")
    assert all(d["day"] != "2026-12-24" for d in health_view(tmp_path / "health.db", TZ, NOW)["dose_days"])


def test_an_unanswered_dose_from_an_earlier_day_says_so(tmp_path):
    db, med = wellbeing(tmp_path)
    _dose_row(db, med, "2026-12-24", "08:00", "due")
    days = health_view(tmp_path / "health.db", TZ, NOW)["dose_days"]
    assert next(d for d in days if d["day"] == "2026-12-24")["status"] == "not answered"


def test_a_medicine_says_when_the_pharmacy_can_give_the_next_supply(tmp_path):
    """The last supply date plus the days the pharmacy makes you wait. Still shown once it's passed,
    so you can see you're able to collect now; none without both."""
    db, med = wellbeing(tmp_path)
    e = Engine(db, None, TZ, clock=lambda: NOW)
    pick = lambda: health_view(tmp_path / "health.db", TZ, NOW)["medicines"][0]["pickup_from"]
    assert pick() is None
    e.save_supply("u-pops", med["id"], {"last_refill": "2026-12-10", "refill_gap": 20})
    assert pick() == "2026-12-30"
    e.save_supply("u-pops", med["id"], {"last_refill": "2026-11-30"})
    assert pick() == "2026-12-20"
    e.save_supply("u-pops", med["id"], {"refill_gap": None})
    assert pick() is None
