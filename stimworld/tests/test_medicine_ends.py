"""Medicines from Health as ends of connections: Everything accounts only."""

from .conftest import run
from .test_access_levels import house  # noqa: F401  (a fixture)
from .test_health_runner import EVENING, own


def medicine(client):
    return client.get("/api/state").json()["health"]["medicines"][0]


def task(client, title):
    return client.post("/api/items", json={"title": title}).json()["item"]


def connect(client, kind, a, b):
    return client.post("/api/connections", json={"kind": kind, "a": a, "b": b})


def outline_ends(client, kind, ident):
    data = client.get(f"/api/outline/{kind}/{ident}").json()
    return [(r["end"]["kind"], r["end"]["title"]) for g in data["groups"] for r in g["rows"]]


def test_a_task_connects_to_a_medicine(tmp_path, client):
    own(tmp_path, None)
    med, pick_up = medicine(client), task(client, "Pick up from the chemist")
    r = connect(client, "connected", {"kind": "task", "id": pick_up["id"]}, {"kind": "medicine", "id": med["id"]})
    assert r.status_code == 200, r.text
    assert ("medicine", "Morning tablet") in outline_ends(client, "task", pick_up["id"])


def test_connect_search_finds_medicines(tmp_path, client):
    own(tmp_path, None)
    pick_up = task(client, "Pick up from the chemist")
    found = client.get(f"/api/connect/search?from=task:{pick_up['id']}&q=morning").json()["results"]
    assert [(f["kind"], f["title"]) for f in found] == [("medicine", "Morning tablet")]


def test_a_medicine_on_a_to_get_list_only_ticks(tmp_path, client):
    own(tmp_path, None)
    med, trip = medicine(client), task(client, "Trip to the chemist")
    c = connect(client, "get", {"kind": "task", "id": trip["id"]}, {"kind": "medicine", "id": med["id"]}).json()
    entry = next(i for i in client.get("/api/state").json()["items"] if i["id"] == trip["id"])["to_get"][0]
    assert entry["other"]["title"] == "Morning tablet"
    assert client.patch(f"/api/connections/{entry['connection']}", json={"ticked": True}).status_code == 200
    after = client.get("/api/state").json()
    assert next(i for i in after["items"] if i["id"] == trip["id"])["to_get"][0]["ticked"]
    assert medicine(client)["left"] == med["left"]  # the supply is Health's to count
    assert c


def test_a_medicine_that_isnt_there_cant_be_connected(tmp_path, client):
    own(tmp_path, None)
    pick_up = task(client, "Pick up from the chemist")
    assert connect(client, "connected", {"kind": "task", "id": pick_up["id"]}, {"kind": "medicine", "id": 9999}).status_code == 422


def test_without_health_there_are_no_medicines(client):
    pick_up = task(client, "Pick up from the chemist")
    assert connect(client, "connected", {"kind": "task", "id": pick_up["id"]}, {"kind": "medicine", "id": 1}).status_code == 422
    assert client.get(f"/api/connect/search?from=task:{pick_up['id']}&q=morning").json()["results"] == []


def test_health_tasks_connect_to_their_medicine(tmp_path, engine, clock, client):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    refill = next(i for i in client.get("/api/state").json()["items"] if i["title"] == "Refill Morning tablet")
    assert ("medicine", "Morning tablet") in outline_ends(client, "task", refill["id"])


def test_assigned_accounts_never_see_a_medicine(tmp_path, house):
    own(tmp_path, None)
    pops, em, mine = house["pops"], house["em"], house["mine"]
    med = medicine(pops)
    connect(pops, "connected", {"kind": "task", "id": mine["id"]}, {"kind": "medicine", "id": med["id"]})
    connect(pops, "get", {"kind": "task", "id": mine["id"]}, {"kind": "medicine", "id": med["id"]})
    assert "Morning tablet" not in str(em.get("/api/state").json())
    assert "Morning tablet" not in str(em.get(f"/api/outline/task/{mine['id']}").json())
    assert "Morning tablet" not in em.get(f"/api/connect/search?from=task:{mine['id']}&q=morning").text
