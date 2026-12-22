"""Waiting on things and meetings, To get lists, and Make a thing from this."""

from .test_connections import meeting, task, thing


def item(engine, end):
    return engine.work.item(end[1])


def status(engine, end):
    return engine.db.one("SELECT status FROM things WHERE id = ?", (end[1],))["status"]


def test_waiting_on_a_thing_stays_until_cleared_by_hand(engine):
    fence, primer = task(engine, "Paint the fence"), thing(engine, "Primer", status="wishlist")
    engine.work.links.add("dependency", fence[1], end=primer)
    assert item(engine, fence)["waiting"]
    engine.register.update(primer[1], {"status": "owned"})
    assert item(engine, fence)["waiting"]
    engine.work.set_markers(fence[1], {"waiting": False})
    assert not item(engine, fence)["waiting"]


def test_waiting_on_a_meeting_stays_until_cleared_by_hand(engine):
    cream, derm = task(engine, "Start the new cream"), meeting(engine, "Dermatologist")
    engine.work.links.add("dependency", cream[1], end=derm)
    assert item(engine, cream)["waiting"]
    other = task(engine, "Something else")
    engine.work.complete(other[1])
    assert item(engine, cream)["waiting"]


def test_waiting_on_a_task_still_clears_itself(engine):
    gate, fence = task(engine, "Hang the gate"), task(engine, "Paint the fence")
    engine.work.links.add("dependency", gate[1], fence[1])
    assert item(engine, gate)["waiting"]
    engine.work.complete(fence[1])
    assert not item(engine, gate)["waiting"]


def test_waiting_on_a_task_and_a_thing_keeps_waiting_after_the_task(engine):
    gate, fence, hinges = task(engine, "Hang the gate"), task(engine, "Paint the fence"), thing(engine, "Hinges")
    engine.work.links.add("dependency", gate[1], fence[1])
    engine.work.links.add("dependency", gate[1], end=hinges)
    engine.work.complete(fence[1])
    assert item(engine, gate)["waiting"]


def test_ticking_a_thing_makes_it_owned_and_untick_undoes(engine):
    c = engine.work.connections
    trip, primer, drill = task(engine, "Trip to Bunnings"), thing(engine, "Primer", status="wishlist"), thing(engine, "Drill")
    p = c.add("get", trip, primer)
    d = c.add("get", trip, drill)
    c.tick(p["id"], True)
    assert status(engine, primer) == "owned"
    c.tick(p["id"], False)
    assert status(engine, primer) == "wishlist"
    c.tick(d["id"], True)
    c.tick(d["id"], False)
    assert status(engine, drill) == "owned"  # it was owned before: unticking doesn't touch it


def test_ticking_a_task_completes_it_and_it_stays_a_task(engine):
    c = engine.work.connections
    trip, screws = task(engine, "Trip to Bunnings"), task(engine, "Buy screws")
    s = c.add("get", trip, screws)
    c.tick(s["id"], True)
    assert item(engine, screws)["status"] == "done"
    c.tick(s["id"], False)
    assert item(engine, screws)["status"] == "open"
    assert engine.db.one("SELECT COUNT(*) AS n FROM things")["n"] == 0


def test_all_got_when_nothing_left_unticked(engine):
    c = engine.work.connections
    trip, primer, brush = task(engine, "Trip to Bunnings"), thing(engine, "Primer"), thing(engine, "Brush")
    p, b = c.add("get", trip, primer), c.add("get", trip, brush)
    assert c.tick(p["id"], True)["all_got"] is False
    assert not item(engine, trip)["all_got"]
    assert c.tick(b["id"], True)["all_got"] is True
    view = item(engine, trip)
    assert view["all_got"] and view["status"] == "open"  # nothing finishes on its own
    assert [(e["other"]["title"], e["ticked"]) for e in view["to_get"]] == [("Primer", 1), ("Brush", 1)]


def test_removing_the_last_unticked_entry_gives_all_got(engine):
    c = engine.work.connections
    trip, primer, brush = task(engine, "Trip to Bunnings"), thing(engine, "Primer"), thing(engine, "Brush")
    p, b = c.add("get", trip, primer), c.add("get", trip, brush)
    c.tick(p["id"], True)
    engine.work.links.remove(b["id"])
    assert item(engine, trip)["all_got"]


def test_an_empty_list_isnt_all_got(engine):
    trip = task(engine, "Trip to Bunnings")
    assert not item(engine, trip)["all_got"] and item(engine, trip)["to_get"] == []


def test_make_a_thing_from_a_task(engine):
    garage = thing(engine, "Garage", kind="room")
    screws = engine.work.create_item({"title": "Buy screws", "description": "8g x 30"})
    engine.register.set_where(screws["id"], garage[1])
    made = engine.register.thing_from_task(screws["id"])
    assert (made["name"], made["status"], made["parent_id"]) == ("Buy screws", "wishlist", garage[1])
    assert made["details"].get("notes") == "8g x 30"
    assert [e["other"]["title"] for e in engine.work.connections.for_end(("thing", made["id"]))] == ["Buy screws"]
    after = engine.work.item(screws["id"])
    assert (after["title"], after["status"]) == ("Buy screws", "open")
