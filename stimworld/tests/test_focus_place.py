"""A task put in today's Focus with no time is placed in the next free gap of today, after now, if one fits."""
from .conftest import run
from .test_blocks import block, meeting, setup, when


def focus(engine, item_id):
    run(engine.item_markers(item_id, {"focus": True}))


def task(engine, title, minutes=30, stream="projects"):
    return engine.work.create_item({"title": title, "streams": [stream], "estimate": minutes})["id"]


def test_focus_puts_it_in_the_next_free_gap(engine, clock):
    setup(engine)
    engine.agenda.events = [meeting("Workshop", "10:00", 60)]
    clock.set(2026, 12, 7, 9, 40)
    t = task(engine, "Report")
    focus(engine, t)
    assert when(engine, t) == ("2026-12-07", "11:00") and engine.work.item(t)["focus"] is True


def test_a_hand_placed_time_stays(engine, clock):
    setup(engine)
    t = block(engine, "Report", "15:00")
    focus(engine, t)
    assert when(engine, t) == ("2026-12-07", "15:00")


def test_no_room_today_leaves_it_untimed(engine, clock):
    setup(engine)
    clock.set(2026, 12, 7, 16, 50)
    t = task(engine, "Big one", minutes=60)
    focus(engine, t)
    assert when(engine, t)[1] is None and engine.work.item(t)["focus"] is True


def test_two_at_once_get_different_gaps(engine, clock, client):
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    a, b = task(engine, "A"), task(engine, "B")
    assert client.post("/api/items/bulk", json={"ids": [a, b], "change": {"focus": True}}).status_code == 200
    assert (when(engine, a)[1], when(engine, b)[1]) == ("09:00", "09:30")


def test_a_home_task_counts_as_busy_for_work(engine, clock):
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    block(engine, "Put a wash on", "09:00", stream="chores")
    t = task(engine, "Report")
    focus(engine, t)
    assert when(engine, t)[1] == "09:30"


def test_a_stopped_focus_task_goes_back_into_the_next_free_gap(engine, clock, client):
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    t = task(engine, "Stopped")
    assert client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": t}).status_code == 200
    clock.set(2026, 12, 7, 9, 20)
    client.post("/api/timer/stop")
    assert when(engine, t)[1] == "09:20"


def test_an_unstarted_focus_task_slides_to_the_next_free_gap(engine, clock):
    from .test_blocks import at
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    t = task(engine, "Slides")
    focus(engine, t)
    assert when(engine, t)[1] == "09:00"
    engine.agenda.events = [meeting("Stand-up", "09:30", 30)]
    at(engine, clock, "09:10")
    assert when(engine, t)[1] == "10:00"  # 9:10 to 9:40 would run into the stand-up
    at(engine, clock, "10:05")
    assert when(engine, t)[1] == "10:05"


def test_a_focus_task_moved_by_hand_stays(engine, clock, client):
    from .test_blocks import at
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    t = task(engine, "Mine")
    focus(engine, t)
    assert client.post("/api/plan", json={"day": "2026-12-07", "slots": [{"item": t, "time": "09:15"}]}).status_code == 200
    at(engine, clock, "09:25")  # past its time, but Move the rest gives a time you set 15 minutes
    assert when(engine, t)[1] == "09:15"


def test_a_finished_focus_task_stays(engine, clock):
    from .test_blocks import at
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    t = task(engine, "Done one")
    focus(engine, t)
    run(engine.item_action(t, "complete"))
    at(engine, clock, "09:40")
    assert when(engine, t)[1] == "09:00"


def test_the_timed_task_is_left_alone(engine, clock, client):
    from .test_blocks import at
    setup(engine)
    clock.set(2026, 12, 7, 9, 0)
    t = task(engine, "Timed")
    assert client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": t}).status_code == 200
    at(engine, clock, "09:40")
    assert when(engine, t)[1] == "09:00"
