"""Connections: subtasks, dependencies, leads to (a task or an event), and plain links."""

import pytest

from app.links import LinkError

from .conftest import run


def make(engine, title, **kw):
    return engine.work.create_item({"title": title, **kw})


def view(engine, item_id):
    return next(i for i in engine.work.items_for_state({}, {}) if i["id"] == item_id)


def kinds(engine, item_id):
    return sorted((c["kind"], c.get("title") or c["event"]["title"]) for c in view(engine, item_id)["connections"])


def test_subtasks_show_progress_and_have_one_parent(engine):
    w = engine.work
    solar = make(engine, "Solar install")
    quote = make(engine, "Get the quote")
    sign = make(engine, "Sign the contract")
    w.links.add("subtask", quote["id"], solar["id"])
    w.links.add("subtask", sign["id"], solar["id"])
    assert view(engine, solar["id"])["subtask_progress"] == {"done": 0, "total": 2}
    assert kinds(engine, quote["id"]) == [("parent", "Solar install")]
    w.complete(quote["id"])
    assert view(engine, solar["id"])["subtask_progress"] == {"done": 1, "total": 2}
    # moving a subtask to another parent replaces the first
    other = make(engine, "Battery")
    w.links.add("subtask", sign["id"], other["id"])
    assert view(engine, solar["id"])["subtask_progress"] == {"done": 1, "total": 1}
    with pytest.raises(LinkError):
        w.links.add("subtask", other["id"], sign["id"])  # a parent can't sit under its own subtask
    with pytest.raises(LinkError):
        w.links.add("linked", sign["id"], sign["id"])


def test_a_dependency_waits_then_tells_the_phone(engine, ha):
    w = engine.work
    w.update_settings({"notify_targets": ["notify.mobile_app_phone"]})
    script = make(engine, "See the doctor for a script")
    pharmacy = make(engine, "Pick up from the pharmacy")
    w.links.add("dependency", pharmacy["id"], script["id"])
    assert view(engine, pharmacy["id"])["waiting"]
    assert kinds(engine, script["id"]) == [("blocks", "Pick up from the pharmacy")]
    with pytest.raises(LinkError):
        w.links.add("dependency", script["id"], pharmacy["id"])  # each waiting on the other
    run(engine.item_action(script["id"], "complete"))
    assert not view(engine, pharmacy["id"])["waiting"]
    sent = [c for c in ha.calls if c[0] == "notify"]
    assert sent and "Pick up from the pharmacy" in str(sent[-1])
    # opening it again puts the Waiting back
    run(engine.item_action(script["id"], "reopen"))
    assert view(engine, pharmacy["id"])["waiting"]


def test_waiting_stays_until_every_dependency_is_done(engine):
    w = engine.work
    a, b, c = make(engine, "A"), make(engine, "B"), make(engine, "C")
    w.links.add("dependency", c["id"], a["id"])
    w.links.add("dependency", c["id"], b["id"])
    w.complete(a["id"])
    assert view(engine, c["id"])["waiting"]
    w.complete(b["id"])
    assert not view(engine, c["id"])["waiting"]


def test_waiting_set_by_hand_is_left_alone(engine):
    w = engine.work
    a, b = make(engine, "A"), make(engine, "B")
    w.set_markers(b["id"], {"waiting": True})
    link = w.links.add("dependency", b["id"], a["id"])
    w.links.remove(link["id"])
    assert view(engine, b["id"])["waiting"]


def test_leads_to_an_event_plans_it_before(engine):
    w = engine.work
    task = make(engine, "Book a babysitter")
    w.links.add("leads_to", task["id"], event={"title": "Dinner", "start": "2026-12-12T19:00:00+11:00"}, lead_days=2)
    row = view(engine, task["id"])
    assert row["planned_day"] == "2026-12-10"
    assert row["connections"][0]["event"]["title"] == "Dinner"
    # a task that's already planned keeps its day
    other = make(engine, "Buy flowers", planned_day="2026-12-08")
    w.links.add("leads_to", other["id"], event={"title": "Dinner", "start": "2026-12-12"})
    assert view(engine, other["id"])["planned_day"] == "2026-12-08"


def test_linked_and_leads_to_tasks_show_both_ways(engine):
    w = engine.work
    a, b, c = make(engine, "A"), make(engine, "B"), make(engine, "C")
    w.links.add("linked", b["id"], a["id"])
    w.links.add("linked", a["id"], b["id"])  # the same link
    w.links.add("leads_to", a["id"], c["id"])
    assert kinds(engine, a["id"]) == [("leads_to", "C"), ("linked", "B")]
    assert kinds(engine, c["id"]) == [("led_by", "A")]
    run(engine.item_action(b["id"], "delete"))
    assert kinds(engine, a["id"]) == [("leads_to", "C")]


def test_quick_add_makes_a_subtask(engine):
    w = engine.work
    solar = make(engine, "Solar install")
    assert w.parse_quick("Sign the contract > solar")["parent"] == {"title": "Solar install", "id": solar["id"],
                                                                    "new": False}
    item = w.quick_add("Sign the contract > Solar")
    assert item["title"] == "Sign the contract"
    assert view(engine, solar["id"])["subtask_progress"]["total"] == 1
    # no such task yet: it's started too
    item = w.quick_add("Book the movers > Moving house")
    assert kinds(engine, item["id"]) == [("parent", "Moving house")]


def test_links_api(client, engine):
    a, b = make(engine, "A"), make(engine, "B")
    r = client.post("/api/links", json={"kind": "dependency", "item": b["id"], "target": a["id"]})
    assert r.status_code == 200
    link = view(engine, b["id"])["connections"][0]["link"]
    assert client.post("/api/links", json={"kind": "dependency", "item": a["id"], "target": b["id"]}).status_code == 422
    assert client.delete(f"/api/links/{link}").status_code == 200
    assert view(engine, b["id"])["connections"] == []


def test_undoing_a_completion_waits_again(engine):
    w = engine.work
    a, b = make(engine, "A"), make(engine, "B")
    w.links.add("dependency", b["id"], a["id"])
    w.complete(a["id"])
    assert not view(engine, b["id"])["waiting"]
    w.undo()
    assert view(engine, b["id"])["waiting"]
