"""The new-work inbox: what arrives from outside is new until it's planned, done, opened or decided; Later hides it until tomorrow."""
from datetime import timedelta

import httpx
import pytest

from app.asana import AsanaClient
from app.main import create_app

from .conftest import make_settings, run
from .test_asana import NOW, SLICE, FakeAsana, make_task
from .test_email import FakeGmail


def item(engine, item_id):
    return engine.work.item(item_id)


def test_an_automations_task_is_new_unless_planned(engine):
    made, _ = run(engine.add_from_ha({"title": "Empty the dryer", "parse": False}))
    assert item(engine, made["id"])["inbox"]
    planned, _ = run(engine.add_from_ha({"title": "Bins out", "parse": False, "planned_day": engine.work.today().isoformat()}))
    assert not item(engine, planned["id"])["inbox"]


def test_your_own_task_isnt_new(client):
    made = client.post("/api/items", json={"title": "Call the plumber"}).json()["item"]
    assert not made["inbox"]


def test_planning_or_deciding_takes_it_out(client, engine):
    a, _ = run(engine.add_from_ha({"title": "First", "parse": False}))
    b, _ = run(engine.add_from_ha({"title": "Second", "parse": False}))
    c, _ = run(engine.add_from_ha({"title": "Third", "parse": False}))
    client.patch(f"/api/items/{a['id']}", json={"importance": "high"})
    assert item(engine, a["id"])["inbox"]  # a stream or importance keeps it in front of you
    client.patch(f"/api/items/{a['id']}", json={"planned_week": engine.work.today().isoformat()})
    assert not item(engine, a["id"])["inbox"]
    assert client.post(f"/api/items/{b['id']}/inbox", json={"seen": True}).status_code == 200
    assert not item(engine, b["id"])["inbox"]
    client.post(f"/api/items/{c['id']}/complete")
    assert item(engine, c["id"])["status"] == "done"


def test_later_hides_it_until_tomorrow(client, engine):
    made, _ = run(engine.add_from_ha({"title": "Not today", "parse": False}))
    client.post(f"/api/items/{made['id']}/inbox", json={"later": True})
    got = item(engine, made["id"])
    assert got["inbox"] and got["inbox_after"] == (engine.work.today() + timedelta(days=1)).isoformat()


def test_health_tasks_never_arrive_in_it(engine):
    made = engine.work.create_item({"title": "Evening dose", "context": "home"}, source="health")
    assert not item(engine, made["id"])["inbox"]


def test_a_starred_email_is_new(tmp_path, clock, ha):
    gmail = FakeGmail()
    eng = create_app(make_settings(tmp_path), clock=clock, ha=ha, gmail=gmail).state.engine
    gmail.star("1001", "Contract renewal")
    run(eng.email.sync_gmail())
    [mail] = [i for i in eng.work.items_for_state({}, {}) if i["kind"] == "email"]
    assert mail["inbox"]


def test_asana_tasks_after_the_first_pull_are_new(tmp_path, clock, ha):
    fake = FakeAsana()
    eng = create_app(make_settings(tmp_path), clock=clock, ha=ha,
                     asana=AsanaClient("good-token", transport=httpx.MockTransport(fake.handler))).state.engine
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    assert not any(i["inbox"] for i in eng.work.items_for_state({}, {}) if i["source"] == "asana")  # the first pull is a baseline
    fake.add(make_task("a9", "Brand new thing", "In progress", 96, 0, 0))
    fake.tasks["a9"]["modified_at"] = NOW.isoformat().replace("+00:00", "Z")
    run(eng.asana.refresh(full=True))
    [new] = [i for i in eng.work.items_for_state({}, {}) if i["title"] == "Brand new thing"]
    assert new["inbox"]


def test_inbox_is_a_built_in_view(client):
    ids = [v["id"] for v in client.get("/api/state").json()["views"]]
    assert ids[-1] == "inbox"


def test_back_to_the_inbox_unplans_it(client, engine):
    task = client.post("/api/items", json={"title": "Quote the deck", "planned_day": "2026-12-07"}).json()["item"]
    got = client.post(f"/api/items/{task['id']}/inbox", json={"back": True}).json()["item"]
    assert got["planned_day"] is None and got["inbox"]
    row = engine.db.one("SELECT inbox, inbox_after FROM items WHERE id = ?", (task["id"],))
    assert row["inbox"] and row["inbox_after"] is None
