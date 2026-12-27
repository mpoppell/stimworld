"""Repeating tasks: setting a rule, the copy that completing makes, taking it back, and what can't repeat."""
from datetime import timedelta

WEEKLY = {"every": 1, "unit": "week"}


def make(client, **data):
    return client.post("/api/items", json={"title": "Water the plants", **data}).json()["item"]


def state_item(client, item_id):
    return next((i for i in client.get("/api/state").json()["items"] if i["id"] == item_id), None)


def copies(client, title="Water the plants"):
    return [i for i in client.get("/api/state").json()["items"] if i["title"] == title and i["status"] == "open"]


def test_completing_makes_the_next_one(client, engine):
    today = engine.work.today()
    task = make(client, planned_day=today.isoformat(), importance="high", estimate=20)
    client.patch(f"/api/items/{task['id']}", json={"due": (today + timedelta(days=2)).isoformat()})
    assert client.patch(f"/api/items/{task['id']}", json={"repeat": WEEKLY}).json()["item"]["repeat"] == WEEKLY
    client.post(f"/api/items/{task['id']}/complete")
    [nxt] = copies(client)
    assert nxt["id"] != task["id"]
    assert nxt["planned_day"] == (today + timedelta(days=7)).isoformat()
    assert nxt["due"].startswith((today + timedelta(days=9)).isoformat())
    assert (nxt["importance"], nxt["estimate"], nxt["streams"], nxt["repeat"]) == ("high", 20, task["streams"], WEEKLY)
    assert state_item(client, task["id"])["status"] == "done"


def test_with_no_dates_its_planned_for_the_next_date(client, engine):
    task = make(client)
    client.patch(f"/api/items/{task['id']}", json={"repeat": {"every": 3, "unit": "day"}})
    client.post(f"/api/items/{task['id']}/complete")
    [nxt] = copies(client)
    assert nxt["planned_day"] == (engine.work.today() + timedelta(days=3)).isoformat()


def test_undo_or_restore_takes_the_copy_back(client):
    task = make(client)
    client.patch(f"/api/items/{task['id']}", json={"repeat": WEEKLY})
    client.post(f"/api/items/{task['id']}/complete")
    assert len(copies(client)) == 1
    client.post("/api/undo")
    assert [i["id"] for i in copies(client)] == [task["id"]]
    client.post(f"/api/items/{task['id']}/complete")
    client.post(f"/api/items/{task['id']}/reopen")
    assert [i["id"] for i in copies(client)] == [task["id"]]


def test_never_stops_it(client):
    task = make(client)
    client.patch(f"/api/items/{task['id']}", json={"repeat": WEEKLY})
    client.patch(f"/api/items/{task['id']}", json={"repeat": None})
    client.post(f"/api/items/{task['id']}/complete")
    assert copies(client) == []


def test_a_bad_rule_or_another_apps_task_is_refused(client, engine):
    task = make(client)
    for bad in ({"every": 1, "unit": "fortnight"}, {"every": 0, "unit": "day"}, {"every": 1, "unit": "week", "on": [9]}, "weekly"):
        assert client.patch(f"/api/items/{task['id']}", json={"repeat": bad}).status_code == 422, bad
    asana = engine.work.create_item({"title": "From Asana"}, source="asana")
    assert client.patch(f"/api/items/{asana['id']}", json={"repeat": WEEKLY}).status_code == 422
