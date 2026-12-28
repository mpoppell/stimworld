"""The week replayed in Landfall: finishes at the hour they happened, focus time, slips, supplies by day, and the summary at the end."""
from app import replay

from .conftest import run


def done_at(engine, clock, title, *args, stream="projects", importance="normal", planned=None):
    item = engine.work.create_item({"title": title, "streams": [stream], "importance": importance, **({"planned_day": planned} if planned else {})})
    clock.set(*args)
    run(engine.item_action(item["id"], "complete"))
    return item


def focus(engine, item_id, start, end):
    engine.db.run("INSERT INTO time_entries (item_id, context, kind, intent, started_at, ended_at) VALUES (?, 'work', 'focus', NULL, ?, ?)", (item_id, start, end))


def week(engine, monday="2026-12-07"):
    return replay.week_replay(engine, None, monday)


def test_finishes_play_at_their_hour_in_their_stream(engine, clock):
    done_at(engine, clock, "Write the spec", 2026, 12, 7, 11, 30, importance="high")
    done_at(engine, clock, "Clean the gutters", 2026, 12, 9, 15, 0, stream="chores")
    out = week(engine)
    done = [e for e in out["events"] if e["kind"] == "done"]
    assert [(e["title"], e["day"], e["hour"], e["ctx"]) for e in done] == [("Write the spec", 0, 11.5, "work"), ("Clean the gutters", 2, 15.0, "home")]
    assert done[0]["stream"] and done[0]["points"] == 5
    assert [d["date"] for d in out["days"]] == [f"2026-12-{n:02d}" for n in range(7, 14)]
    assert out["days"][0]["supplies"] == 5 and out["days"][2]["supplies"] == 3
    assert out["summary"]["done"] == 2 and out["summary"]["by_stream"]


def test_focus_time_glows_and_counts_against_capacity(engine, clock):
    task = engine.work.create_item({"title": "Deep work", "streams": ["projects"]})
    focus(engine, task["id"], "2026-12-08T09:00:00+11:00", "2026-12-08T10:30:00+11:00")
    out = week(engine)
    [glow] = [e for e in out["events"] if e["kind"] == "focus"]
    assert (glow["day"], glow["hour"], glow["minutes"], glow["ctx"]) == (1, 9.0, 90, "work")
    assert out["days"][1]["logged_minutes"] == 90
    assert out["days"][1]["capacity_minutes"] == round(7.6 * 60) and out["days"][5]["capacity_minutes"] == 0


def test_slips_from_a_move_later_and_from_an_open_task_past_its_day(engine, clock):
    moved = engine.work.create_item({"title": "Book the sparky", "streams": ["chores"], "planned_day": "2026-12-07"})
    stuck = engine.work.create_item({"title": "Quote the deck", "streams": ["chores"], "planned_day": "2026-12-08"})
    clock.set(2026, 12, 8, 9, 0)
    engine.work.update_item(moved["id"], {"planned_day": "2026-12-10"})
    clock.set(2026, 12, 11, 9, 0)
    out = week(engine)
    slips = {(e["title"], e["day"]) for e in out["events"] if e["kind"] == "slipped"}
    assert slips == {("Book the sparky", 0), ("Quote the deck", 1), ("Book the sparky", 3)}
    assert {c["title"] for c in out["summary"]["carried"]} == {"Book the sparky", "Quote the deck"}


def test_next_weeks_load_from_estimates_and_capacity_from_settings(engine, clock):
    engine.work.update_settings({"capacity_hours": [8, 8, 8, 8, 6, 2, 0]})
    engine.work.create_item({"title": "Roadmap", "streams": ["projects"], "planned_day": "2026-12-14", "estimate": 120})
    out = week(engine)
    nxt = out["summary"]["next_week"]
    assert nxt[0] == {"date": "2026-12-14", "planned_minutes": 120, "capacity_minutes": 480}
    assert nxt[5]["capacity_minutes"] == 120


def test_a_bad_capacity_is_refused(engine):
    import pytest
    from app.work import ValidationError
    for bad in ([8] * 6, [25] * 7, ["lots"] * 7):
        with pytest.raises(ValidationError):
            engine.work.update_settings({"capacity_hours": bad})


def city(props, roads=0):
    return {"moves": {}, "swaps": {}, "added": [], "savedAt": 1, "city": {"roads": [{"id": n, "a": {"x": 0, "z": 0}, "b": {"x": 1, "z": 1}} for n in range(roads)],
            "zones": [], "props": [{"id": 100 + n, "kind": k, "x": 0, "z": 0, "a": 0} for n, k in enumerate(props)], "extra": 0, "nid": 200}}


def test_builds_in_the_valley_are_recorded_and_replayed(client, clock):
    client.put("/api/game/doc/layout/valley", json=city(["lamp", "bench"], roads=1))
    clock.set(2026, 12, 9, 18, 0)
    client.put("/api/game/doc/layout/valley", json=city(["lamp", "bench", "tree"], roads=1))
    clock.set(2026, 12, 9, 19, 0)
    client.put("/api/game/doc/layout/valley", json=city(["lamp"], roads=1))  # taking away isn't a build
    out = client.get("/api/game/replay", params={"week": "2026-12-07"}).json()
    builds = [(e["day"], e["hour"], e["added"]) for e in out["events"] if e["kind"] == "built"]
    assert builds == [(0, 10.0, 3), (2, 18.0, 1)]


def test_doses_never_play(engine, clock):
    item = engine.work.create_item({"title": "Take Brightleaf (8:00am)", "streams": ["chores"]})
    engine.db.run("UPDATE items SET source = 'ha_todo' WHERE id = ?", (item["id"],))
    run(engine.item_action(item["id"], "complete"))
    assert all(not e["title"].startswith("Take ") for e in week(engine)["events"] if "title" in e)


def test_a_week_is_named_by_any_day_in_it_and_a_bad_one_is_refused(client):
    assert client.get("/api/game/replay", params={"week": "2026-12-10"}).json()["week"] == "2026-12-07"
    assert client.get("/api/game/replay").json()["week"] == "2026-12-07"  # this week
    assert client.get("/api/game/replay", params={"week": "soon"}).status_code == 422
