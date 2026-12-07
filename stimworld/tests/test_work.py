import pytest

from app.db import Conflict
from app.work import ValidationError

from .conftest import run


def sid(engine, key):
    return engine.work.find_stream(key)["id"]


def test_default_streams(engine):
    names = {(s["name"], s["context"]) for s in engine.work.streams()}
    assert ("Shopping", "home") in names and ("Support & BAU", "work") in names
    assert engine.work.find_stream("shopping")["todo_entity"] == "todo.shopping_list"


def test_quick_add_parses_streams_importance_and_day(engine):
    p = engine.work.parse_quick("Replace filters #chores #homeproj ! tomorrow")
    assert p["title"] == "Replace filters"
    assert p["streams"] == ["chores", "home-projects"]
    assert p["importance"] == "high" and p["planned_day"] == "2026-12-08"
    p = engine.work.parse_quick("Plan monday stand-up on fri")
    assert p["title"] == "Plan monday stand-up" and p["planned_day"] == "2026-12-11"
    p = engine.work.parse_quick("Book dentist #nope")
    assert p["title"] == "Book dentist #nope" and p["streams"] == []


def test_quick_add_uses_context_default_stream(engine):
    item = run(engine.quick_add("Timesheet", "work"))
    assert item["streams"] == [sid(engine, "admin-meetings")] and item["contexts"] == ["work"]


def test_item_in_two_streams_shows_in_both_contexts(engine):
    item = engine.work.create_item({"title": "WFH desk setup", "streams": ["homelab", "admin-meetings"]})
    assert item["contexts"] == ["home", "work"]
    assert item["primary_stream_id"] == sid(engine, "homelab")
    item = engine.work.update_item(item["id"], {"primary_stream": "admin-meetings"})
    assert item["primary_stream_id"] == sid(engine, "admin-meetings")
    with pytest.raises(ValidationError):
        engine.work.update_item(item["id"], {"streams": []})


def test_complete_clears_markers_and_restore_brings_them_back(engine):
    item = engine.work.create_item({"title": "Release notes", "streams": ["projects"]})
    engine.work.set_markers(item["id"], {"focus": True, "in_progress": True})
    item = engine.work.item(item["id"])
    assert item["focus"] and item["in_progress"] and item["planned_day"] == "2026-12-07" and item["today"]
    done = engine.work.complete(item["id"])
    assert done["status"] == "done" and not done["focus"] and not done["in_progress"]
    back = engine.work.reopen(item["id"])
    assert back["focus"] and back["in_progress"]


def test_undo_within_window(engine, clock):
    item = engine.work.create_item({"title": "Bins"})
    engine.work.archive(item["id"])
    assert engine.work.pending_undo()["label"] == "Archived Bins"
    engine.work.undo()
    assert engine.work.item(item["id"])["status"] == "open"
    engine.work.delete(item["id"])
    clock.advance(minutes=11)
    assert engine.work.pending_undo() is None
    with pytest.raises(ValidationError):
        engine.work.undo()


def test_focus_cap(engine):
    engine.work.update_settings({"focus_cap": 1})
    a = engine.work.create_item({"title": "A", "focus": True})
    assert a["focus"]
    b = engine.work.create_item({"title": "B"})
    with pytest.raises(ValidationError):
        engine.work.set_markers(b["id"], {"focus": True})


def test_focus_lapses_next_day_and_carry_over_counts_working_days(engine, clock):
    item = engine.work.create_item({"title": "Report", "focus": True})
    clock.set(2026, 12, 14, 9, 0)  # the next Monday: 5 working days later
    item = engine.work.item(item["id"])
    assert not item["focus"] and item["carried"] == 5 and item["today"]


def test_priority_order_moves_preserve_others(engine):
    a, b, c, d = (engine.work.create_item({"title": t}) for t in "ABCD")

    def order():
        return [i["title"] for i in engine.work.items_for_state({}, {})]

    assert order() == ["A", "B", "C", "D"]
    engine.work.move(c["id"], before_id=a["id"])
    assert order() == ["C", "A", "B", "D"]
    engine.work.move(a["id"], after_id=d["id"])
    assert order() == ["C", "B", "D", "A"]
    # new work sorts after ordered work
    engine.work.create_item({"title": "E", "importance": "critical"})
    assert order()[-1] == "E"


def test_conflicting_edit_is_refused(engine):
    item = engine.work.create_item({"title": "Draft", "description": "v1"})
    engine.work.update_item(item["id"], {"description": "v2 from another tab"})
    with pytest.raises(Conflict):
        engine.work.update_item(item["id"], {"description": "mine", "expected": {"description": "v1"}})


def test_reminder_notification_and_actions(engine, clock, ha):
    engine.work.update_settings({"notify_targets": ["notify.mobile_app_phone"]})
    item = engine.work.create_item({"title": "Call plumber", "remind_at": "2026-12-07T10:30:00"})
    clock.set(2026, 12, 7, 10, 31)
    run(engine.tick())
    note = ha.notifications()[-1]
    assert note["message"] == "Call plumber"
    assert [a["action"] for a in note["data"]["actions"]] == [f"STIMWORLD_DONE_{item['id']}",
                                                              f"STIMWORLD_SNOOZE_{item['id']}"]
    run(engine.notification_action(f"STIMWORLD_SNOOZE_{item['id']}"))
    assert engine.work.item(item["id"])["remind_at"] == "2026-12-07T11:31:00+11:00"
    run(engine.notification_action(f"STIMWORLD_DONE_{item['id']}"))
    assert engine.work.item(item["id"])["status"] == "done"


def test_streams_crud(engine):
    s = engine.work.create_stream({"name": "Garden", "context": "home", "color": "#228833"})
    assert s["key"] == "garden"
    engine.work.update_stream(s["id"], {"name": "Garden & yard", "todo_entity": "todo.garden"})
    with pytest.raises(ValidationError):
        engine.work.update_stream(sid(engine, "chores"), {"todo_entity": "todo.garden"})
    engine.work.update_stream(s["id"], {"archived": True})
    assert all(x["id"] != s["id"] for x in engine.work.streams())


def test_a_utc_due_time_lands_on_the_local_day(engine, clock):
    """Asana's due_at is UTC: 22:15Z on the 7th is 9:15am on the 8th in Melbourne, so not today."""
    from app.work import due_day

    assert due_day("2026-12-07T22:15:00.000Z", clock.now.tzinfo).isoformat() == "2026-12-08"
    assert due_day("2026-12-07", clock.now.tzinfo).isoformat() == "2026-12-07"
    w = engine.work
    item = w.create_item({"title": "Web WIP"})
    w.db.run("UPDATE items SET due = ? WHERE id = ?", ("2026-12-07T22:15:00.000Z", item["id"]))
    item = w.item(item["id"])
    assert not item["today"] and not item["overdue"]
    clock.set(2026, 12, 8, 8, 0)
    assert w.item(item["id"])["today"]
