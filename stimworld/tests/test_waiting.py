"""Waiting clears itself: on a thing once you have it (and comes back if it's back on the wish list)."""

from .test_connections import meeting, task, thing


def waiting(engine, end):
    return bool(engine.db.one("SELECT waiting FROM items WHERE id = ?", (end[1],))["waiting"])


def wait_on(engine, a, b):
    engine.work.links.add("dependency", a[1], end=b)


def test_waiting_on_a_thing_clears_once_you_have_it(engine):
    hang, gate = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist")
    wait_on(engine, hang, gate)
    assert waiting(engine, hang)
    engine.register.update(gate[1], {"status": "owned"})
    assert not waiting(engine, hang)


def test_back_on_the_wish_list_waits_again(engine):
    hang, gate = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist")
    wait_on(engine, hang, gate)
    engine.register.update(gate[1], {"status": "owned"})
    engine.register.update(gate[1], {"status": "wishlist"})
    assert waiting(engine, hang)


def test_ticking_it_off_a_to_get_list_counts(engine):
    hang, gate, trip = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist"), task(engine, "Trip to Bunnings")
    wait_on(engine, hang, gate)
    row = engine.work.connections.add("get", trip, gate)
    engine.work.connections.tick(row["id"], True)
    assert not waiting(engine, hang)
    engine.work.connections.tick(row["id"], False)
    assert waiting(engine, hang)


def test_a_thing_you_already_have_doesnt_make_it_wait(engine):
    hang, drill = task(engine, "Hang the gate"), thing(engine, "Drill", status="owned")
    wait_on(engine, hang, drill)
    assert not waiting(engine, hang)


def test_still_waits_while_something_else_is_still_needed(engine):
    hang, gate, hinges = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist"), task(engine, "Buy hinges")
    wait_on(engine, hang, gate)
    engine.work.links.add("dependency", hang[1], hinges[1])
    engine.register.update(gate[1], {"status": "owned"})
    assert waiting(engine, hang)
    engine.work.complete(hinges[1])
    assert not waiting(engine, hang)


def test_waiting_set_by_hand_stays(engine):
    hang, gate = task(engine, "Hang the gate"), thing(engine, "Gate", status="owned")
    engine.work.set_markers(hang[1], {"waiting": True})
    wait_on(engine, hang, gate)
    engine.register.update(gate[1], {"status": "lent"})
    assert waiting(engine, hang)


def test_waiting_on_a_meeting_still_waits(engine):
    hang, standup = task(engine, "Hang the gate"), meeting(engine, "Standup")
    wait_on(engine, hang, standup)
    assert waiting(engine, hang)
