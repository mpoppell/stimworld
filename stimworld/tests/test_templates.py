"""Templates: a task with its subtasks, saved and made again, planned around a start day."""


def make(client, title, **more):
    return client.post("/api/items", json={"title": title, **more}).json()["item"]


def sub(client, child, parent):
    assert client.post("/api/links", json={"kind": "subtask", "item": child["id"], "target": parent["id"]}).status_code == 200


def trip(client):
    top = make(client, "Bali trip", planned_day="2027-03-20", streams=["personal"], importance="high", description="Pack light")
    sitter = make(client, "Book the cat sitter", planned_day="2027-03-06", estimate=15)
    packing = make(client, "Pack", planned_day="2027-03-19")
    shoes = make(client, "Find the hiking shoes")
    for child, parent in ((sitter, top), (packing, top), (shoes, packing)):
        sub(client, child, parent)
    client.patch(f"/api/items/{packing['id']}", json={"checklist": [{"text": "Passport"}, {"text": "Chargers", "done": True}]})
    return top


def test_save_a_task_and_its_subtasks_with_days_around_the_top_one(client):
    top = trip(client)
    t = client.post("/api/templates", json={"from": top["id"]}).json()["template"]
    assert t["name"] == "Bali trip"
    root = t["root"]
    assert (root["title"], root["offset"], root["importance"], root["streams"], root["description"]) == ("Bali trip", 0, "high", ["personal"], "Pack light")
    kids = {c["title"]: c for c in root["children"]}
    assert kids["Book the cat sitter"]["offset"] == -14 and kids["Book the cat sitter"]["estimate"] == 15
    assert kids["Pack"]["offset"] == -1 and kids["Pack"]["checklist"] == ["Passport", "Chargers"]
    assert kids["Pack"]["children"][0]["title"] == "Find the hiking shoes" and kids["Pack"]["children"][0]["offset"] is None
    assert client.get("/api/state").json()["templates"][0]["id"] == t["id"]


def test_make_it_again_around_a_new_day(client):
    t = client.post("/api/templates", json={"from": trip(client)["id"]}).json()["template"]
    got = client.post(f"/api/templates/{t['id']}/use", json={"start": "2027-09-10"}).json()
    top = got["item"]
    items = {i["title"]: i for i in client.get("/api/state").json()["items"] if i["id"] >= top["id"]}
    assert items["Bali trip"]["planned_day"] == "2027-09-10" and items["Bali trip"]["importance"] == "high"
    assert items["Book the cat sitter"]["planned_day"] == "2027-08-27"
    assert items["Pack"]["planned_day"] == "2027-09-09" and [s["done"] for s in items["Pack"]["checklist"]] == [False, False]
    assert items["Find the hiking shoes"]["planned_day"] is None
    parents = {c["title"]: c for c in items["Pack"]["connections"] if c.get("kind") == "subtask"}
    assert "Find the hiking shoes" in parents or any(c.get("title") == "Bali trip" for c in items["Pack"]["connections"])


def test_without_a_start_day_nothing_is_planned(client):
    t = client.post("/api/templates", json={"from": trip(client)["id"]}).json()["template"]
    top = client.post(f"/api/templates/{t['id']}/use", json={}).json()["item"]
    assert top["planned_day"] is None


def test_rename_change_days_and_delete(client):
    t = client.post("/api/templates", json={"from": trip(client)["id"], "name": "Overseas trip"}).json()["template"]
    sitter = next(c for c in t["root"]["children"] if c["title"] == "Book the cat sitter")
    t2 = client.patch(f"/api/templates/{t['id']}", json={"name": "Holiday", "offsets": {sitter["key"]: -21}}).json()["template"]
    assert t2["name"] == "Holiday" and next(c for c in t2["root"]["children"] if c["key"] == sitter["key"])["offset"] == -21
    assert client.patch(f"/api/templates/{t['id']}", json={"offsets": {sitter["key"]: 9999}}).status_code == 422
    assert client.patch(f"/api/templates/{t['id']}", json={"name": "  "}).status_code == 422
    client.delete(f"/api/templates/{t['id']}")
    assert client.get("/api/state").json()["templates"] == []
    assert client.post(f"/api/templates/{t['id']}/use", json={}).status_code == 404


def test_a_bad_start_day_is_refused(client):
    t = client.post("/api/templates", json={"from": trip(client)["id"]}).json()["template"]
    assert client.post(f"/api/templates/{t['id']}/use", json={"start": "soon"}).status_code == 422
