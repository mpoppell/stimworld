"""Changing many tasks at once: one change to each, through the same steps as one at a time, and one undo for all."""
from datetime import date

import pytest


def make(client, *titles):
    return [client.post("/api/items", json={"title": t}).json()["item"]["id"] for t in titles]


def items(client, ids):
    got = {i["id"]: i for i in client.get("/api/state").json()["items"]}
    return [got.get(i) for i in ids]


def bulk(client, ids, change):
    return client.post("/api/items/bulk", json={"ids": ids, "change": change})


def test_plan_many_then_undo_them_all(client):
    ids = make(client, "One", "Two", "Three")
    assert bulk(client, ids, {"planned_day": "2027-01-05"}).status_code == 200
    assert [i["planned_day"] for i in items(client, ids)] == ["2027-01-05"] * 3
    undo = client.get("/api/state").json()["undo"]
    assert undo["label"] == "Planned 3 tasks"
    client.post("/api/undo")
    assert [i["planned_day"] for i in items(client, ids)] == [None] * 3


def test_complete_many_then_undo_them_all(client):
    ids = make(client, "Four", "Five")
    bulk(client, ids, {"complete": True})
    assert [i["status"] for i in items(client, ids)] == ["done", "done"]
    client.post("/api/undo")
    assert [i["status"] for i in items(client, ids)] == ["open", "open"]


@pytest.mark.parametrize("change, field, value", [
    ({"planned_week": "2027-01-04"}, "planned_week", "2027-01-04"),
    ({"importance": "high"}, "importance", "high"),
    ({"focus": True}, "focus", True),
])
def test_each_change(client, change, field, value):
    ids = make(client, "Six", "Seven")
    assert bulk(client, ids, change).status_code == 200
    assert [i[field] for i in items(client, ids)] == [value, value]


def test_unplan_and_stream(client):
    ids = make(client, "Eight", "Nine")
    bulk(client, ids, {"planned_day": "2027-01-05"})
    bulk(client, ids, {"unplan": True})
    assert [(i["planned_day"], i["planned_week"]) for i in items(client, ids)] == [(None, None)] * 2
    client.post("/api/streams", json={"name": "Garden", "context": "home"})
    stream = next(s["id"] for s in client.get("/api/state").json()["streams"] if s["name"] == "Garden")
    bulk(client, ids, {"streams": [stream]})
    assert [i["streams"] for i in items(client, ids)] == [[stream], [stream]]
    client.post("/api/undo")
    assert all(stream not in i["streams"] for i in items(client, ids))


def test_archive_many(client):
    ids = make(client, "Ten", "Eleven")
    bulk(client, ids, {"archive": True})
    assert items(client, ids) == [None, None]


def test_what_isnt_a_change_is_refused(client):
    ids = make(client, "Twelve")
    assert bulk(client, ids, {"title": "Renamed"}).status_code == 422
    assert bulk(client, ids, {"complete": True, "archive": True}).status_code == 422
    assert bulk(client, [], {"complete": True}).status_code == 422
    assert bulk(client, list(range(1, 300)), {"complete": True}).status_code == 422
    assert bulk(client, [999999], {"complete": True}).status_code == 404


def test_planning_a_week_clears_the_day(client):
    ids = make(client, "Thirteen")
    bulk(client, ids, {"planned_day": "2027-01-05"})
    bulk(client, ids, {"planned_week": "2027-01-11"})
    assert [(i["planned_day"], i["planned_week"]) for i in items(client, ids)] == [(None, "2027-01-11")]


def test_a_status_for_many_sets_in_progress_or_waiting_and_clears_the_other(client):
    a, b = (client.post("/api/items", json={"title": t}).json()["item"] for t in ("Draft", "Chase"))
    client.post(f"/api/items/{b['id']}/markers", json={"waiting": True})
    assert client.post("/api/items/bulk", json={"ids": [a["id"], b["id"]], "change": {"status": "in_progress"}}).status_code == 200
    got = {i["id"]: i for i in client.get("/api/state").json()["items"]}
    assert [(got[x]["in_progress"], got[x]["waiting"]) for x in (a["id"], b["id"])] == [(True, False), (True, False)]
    client.post("/api/items/bulk", json={"ids": [a["id"]], "change": {"status": "todo"}})
    got = {i["id"]: i for i in client.get("/api/state").json()["items"]}
    assert (got[a["id"]]["in_progress"], got[a["id"]]["waiting"]) == (False, False)
    assert client.post("/api/items/bulk", json={"ids": [a["id"]], "change": {"status": "maybe"}}).status_code == 422
