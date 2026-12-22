"""One connections list: any task, thing or meeting connects to any other."""

import pytest

from app.links import LinkError


def task(engine, title):
    return ("task", engine.work.create_item({"title": title})["id"])


def thing(engine, name, **kw):
    return ("thing", engine.register.create({"name": name, **kw})["id"])


def meeting(engine, title):
    row = engine.db.run("INSERT INTO meetings (title, created_at, updated_at) VALUES (?, '2026-12-22', '2026-12-22')",
                        (title,))
    return ("meeting", row.lastrowid)


def others(engine, end, kinds=None):
    return sorted((c["label"], c["other"]["title"]) for c in engine.work.connections.for_end(end, kinds))


def test_any_two_ends_connect_as_connected(engine):
    c = engine.work.connections
    fence, primer, dentist = task(engine, "Paint the fence"), thing(engine, "Primer"), meeting(engine, "Dentist")
    gate = task(engine, "Hang the gate")
    c.add("connected", fence, primer)
    c.add("connected", primer, dentist)
    c.add("connected", gate, fence)
    assert others(engine, fence) == [("Connected", "Hang the gate"), ("Connected", "Primer")]
    assert others(engine, primer) == [("Connected", "Dentist"), ("Connected", "Paint the fence")]
    assert others(engine, dentist) == [("Connected", "Primer")]
    entry = engine.work.connections.for_end(primer)[0]
    assert set(entry) >= {"id", "kind", "label", "side", "other", "ticked", "main", "origin"}
    assert set(entry["other"]) >= {"kind", "id", "title", "status", "sub"}


@pytest.mark.parametrize("kind, a, b", [("where", "task", "task"), ("get", "thing", "task"), ("subtask", "task", "thing"),
                                        ("connects_via", "task", "thing"), ("dependency", "thing", "task"),
                                        ("leads_to", "task", "thing")])
def test_kinds_refuse_wrong_ends(engine, kind, a, b):
    make = {"task": lambda n: task(engine, n), "thing": lambda n: thing(engine, n)}
    with pytest.raises(LinkError, match="Those two can't be connected that way"):
        engine.work.connections.add(kind, make[a]("One"), make[b]("Two"))


def test_unknown_kind_is_refused(engine):
    with pytest.raises(LinkError):
        engine.work.connections.add("friends", task(engine, "A"), task(engine, "B"))


def test_connected_is_one_row_either_way(engine):
    c = engine.work.connections
    a, b = task(engine, "A"), thing(engine, "B")
    first = c.add("connected", a, b)
    again = c.add("connected", b, a)
    assert first["id"] == again["id"]
    assert engine.db.one("SELECT COUNT(*) AS n FROM connections")["n"] == 1


def test_an_end_cant_connect_to_itself(engine):
    a = task(engine, "A")
    with pytest.raises(LinkError):
        engine.work.connections.add("connected", a, a)


def test_several_places_one_main(engine):
    r, c = engine.register, engine.work.connections
    garage, shed = thing(engine, "Garage", kind="room"), thing(engine, "Shed", kind="room")
    sweep = task(engine, "Sweep")
    r.set_where(sweep[1], garage[1])
    c.add("where", sweep, shed)
    row = engine.db.one("SELECT thing_id FROM items WHERE id = ?", (sweep[1],))
    assert row["thing_id"] == garage[1]
    assert others(engine, sweep, ["where"]) == [("Where", "Garage"), ("Where", "Shed")]
    assert [e["main"] for e in c.for_end(sweep, ["where"]) if e["other"]["title"] == "Garage"] == [1]
    r.set_main_where(sweep[1], shed[1])
    assert engine.db.one("SELECT thing_id FROM items WHERE id = ?", (sweep[1],))["thing_id"] == shed[1]
    assert others(engine, garage, ["where"]) == [("Here", "Sweep")]
    r.set_where(sweep[1], None)
    assert others(engine, sweep, ["where"]) == []
    assert engine.db.one("SELECT thing_id FROM items WHERE id = ?", (sweep[1],))["thing_id"] is None


def test_set_where_replaces_the_main_place(engine):
    r = engine.register
    garage, shed = thing(engine, "Garage", kind="room"), thing(engine, "Shed", kind="room")
    sweep = task(engine, "Sweep")
    r.set_where(sweep[1], garage[1])
    r.set_where(sweep[1], shed[1])
    assert others(engine, sweep, ["where"]) == [("Where", "Shed")]


def test_deleted_task_hides_and_undo_restores(engine):
    drill, job = thing(engine, "Drill"), task(engine, "Drill the holes")
    engine.work.connections.add("connected", job, drill)
    engine.work.delete(job[1])
    assert others(engine, drill) == []
    engine.work.undo()
    assert others(engine, drill) == [("Connected", "Drill the holes")]


def test_deleting_a_thing_drops_its_connections(engine):
    drill, job = thing(engine, "Drill"), task(engine, "Drill the holes")
    engine.work.connections.add("connected", job, drill)
    engine.register.delete(drill[1])
    assert engine.db.one("SELECT COUNT(*) AS n FROM connections")["n"] == 0
    assert others(engine, job) == []


def test_ties_live_in_the_list_and_keep_their_shape(engine):
    r = engine.register
    bulb, hub = thing(engine, "Bulb"), thing(engine, "Hub")
    tie = r.tie({"kind": "connects_via", "from_id": bulb[1], "to_id": hub[1], "note": "Zigbee"})
    assert {k: tie[k] for k in ("kind", "from_id", "to_id", "note")} == {
        "kind": "connects_via", "from_id": bulb[1], "to_id": hub[1], "note": "Zigbee"}
    assert r.view()["ties"] == [tie]
    assert others(engine, bulb) == [("Connects via", "Hub")]
    r.untie(tie["id"])
    assert r.view()["ties"] == []
