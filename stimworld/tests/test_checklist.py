"""A checklist inside a task: steps kept with the task (in Stimworld only), ticked, and copied unticked when it repeats."""


def make(client, title="Pack for the trip"):
    return client.post("/api/items", json={"title": title}).json()["item"]


def test_steps_are_kept_and_ticked(client):
    task = make(client)
    steps = [{"text": "Passport"}, {"text": "Chargers", "done": True}]
    got = client.patch(f"/api/items/{task['id']}", json={"checklist": steps}).json()["item"]["checklist"]
    assert [(s["text"], s["done"]) for s in got] == [("Passport", False), ("Chargers", True)]
    assert all(isinstance(s["id"], str) and s["id"] for s in got)
    got[0]["done"] = True
    again = client.patch(f"/api/items/{task['id']}", json={"checklist": got}).json()["item"]["checklist"]
    assert [s["id"] for s in again] == [s["id"] for s in got] and again[0]["done"]


def test_empty_steps_go_and_limits_hold(client):
    task = make(client)
    got = client.patch(f"/api/items/{task['id']}", json={"checklist": [{"text": "  "}, {"text": "x" * 500}]}).json()["item"]["checklist"]
    assert [len(s["text"]) for s in got] == [300]
    assert client.patch(f"/api/items/{task['id']}", json={"checklist": [{"text": "a"}] * 201}).status_code == 422
    assert client.patch(f"/api/items/{task['id']}", json={"checklist": "Passport"}).status_code == 422


def test_a_repeat_copies_it_unticked(client):
    task = make(client, "Weekly shop")
    client.patch(f"/api/items/{task['id']}", json={"checklist": [{"text": "Milk", "done": True}], "repeat": {"every": 1, "unit": "week"}})
    client.post(f"/api/items/{task['id']}/complete")
    [nxt] = [i for i in client.get("/api/state").json()["items"] if i["title"] == "Weekly shop" and i["status"] == "open"]
    assert [(s["text"], s["done"]) for s in nxt["checklist"]] == [("Milk", False)]
