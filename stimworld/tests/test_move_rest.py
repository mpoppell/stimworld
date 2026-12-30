"""Move the rest: missed blocks and earlier days' leftovers go into the next free time, by themselves or with the button."""
from .conftest import run
from .test_blocks import asks, at, block, meeting, setup, when


def test_a_missed_block_moves_to_the_next_free_gap_after_15_minutes(engine, clock):
    setup(engine)
    a, b = block(engine, "A", "10:00"), block(engine, "B", "10:30")
    engine.agenda.events = [meeting("Stand-up", "10:30", 30)]
    at(engine, clock, "10:14")
    assert when(engine, a) == ("2026-12-07", "10:00")
    at(engine, clock, "10:15")
    assert when(engine, a) == ("2026-12-07", "11:00")  # B at 10:30 is now missed too, but not by 15 minutes yet
    assert engine.work.pending_undo()["label"] == "Moved 1 task to free time"


def test_it_is_asked_again_at_its_new_time_and_goes_to_tomorrow_after_two_misses(engine, clock):
    setup(engine)
    a = block(engine, "A", "10:00")
    at(engine, clock, "10:00")
    at(engine, clock, "10:15")
    new = when(engine, a)[1]
    at(engine, clock, new)
    assert asks(engine)[-1][0] == "Stimworld · A starts now"
    h, m = (int(x) for x in new.split(":"))
    at(engine, clock, f"{h + (m + 15) // 60:02d}:{(m + 15) % 60:02d}")
    assert when(engine, a) == ("2026-12-08", "09:00")


def test_earlier_days_leftovers_come_into_today_at_six(engine, clock):
    setup(engine)
    old = block(engine, "Old work", "14:00", day="2026-12-04")
    chore = block(engine, "Old chore", "19:00", stream="chores", day="2026-12-06")
    today = block(engine, "Today's", "09:00")
    at(engine, clock, "05:59")
    assert when(engine, old) == ("2026-12-04", "14:00")
    at(engine, clock, "06:00")
    assert when(engine, old) == ("2026-12-07", "09:30")  # after today's 9:00 block, in work hours
    assert when(engine, chore) == ("2026-12-07", "08:00")
    assert when(engine, today) == ("2026-12-07", "09:00")


def test_the_button_moves_the_rest_from_now_without_waiting(engine, clock, client):
    setup(engine)
    a, b, c = block(engine, "A", "10:00"), block(engine, "B", "10:20"), block(engine, "C", "13:00")
    clock.set(2026, 12, 7, 10, 32)  # before the minute tick, which would move A by itself
    assert client.get("/api/state").json()["to_move"] == 2
    assert client.post("/api/blocks/move-rest").json() == {"moved": 2}
    assert [when(engine, i)[1] for i in (a, b, c)] == ["10:35", "11:05", "13:00"]


def test_assigned_and_timeless_tasks_stay_put(engine, clock, house):
    setup(engine)
    mine = house["mine"]["id"]
    engine.work.update_item(mine, {"planned_day": "2026-12-07", "planned_time": "10:00"})
    at(engine, clock, "11:00")
    assert when(engine, mine) == ("2026-12-07", "10:00")
    assert house["em"].get("/api/state").json()["to_move"] == 0


from .test_access_levels import house  # noqa: E402,F401  (the accounts fixture)


def test_a_task_just_placed_by_hand_on_a_past_time_stays_for_an_hour(engine, clock):
    setup(engine)
    clock.set(2026, 12, 7, 11, 0)
    a = block(engine, "Done earlier, logging it", "09:30")  # placed at 11:00 onto a time that has passed
    at(engine, clock, "11:30")
    assert when(engine, a) == ("2026-12-07", "09:30")
    at(engine, clock, "12:00")
    assert when(engine, a)[1] >= "12:00"


def test_a_task_placed_by_hand_on_a_past_time_stays_while_a_timer_runs(engine, clock, client):
    setup(engine)
    clock.set(2026, 12, 7, 11, 0)
    client.post("/api/timer/start", json={"mode": "pomodoro"})  # timing, but no task
    a = block(engine, "Logged after the fact", "09:30")
    at(engine, clock, "11:05")
    assert when(engine, a) == ("2026-12-07", "09:30")


def test_worked_today_is_not_moved(engine, clock):
    setup(engine)
    a = block(engine, "Worked", "10:00")
    engine.db.run("INSERT INTO time_entries (item_id, kind, started_at, ended_at) VALUES (?, 'pomodoro', ?, ?)",
                  (a, "2026-12-07T09:00:00+11:00", "2026-12-07T09:20:00+11:00"))
    at(engine, clock, "10:20")
    assert when(engine, a) == ("2026-12-07", "10:00")
    assert engine.to_move() == 0
