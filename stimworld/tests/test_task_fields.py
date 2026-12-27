"""Fields of your own on tasks: made, renamed, changed and removed like the Blueprint's, with values on any task (kept in Stimworld)."""


def make(client, title="Quote the deck"):
    return client.post("/api/items", json={"title": title}).json()["item"]


def field(client, label, kind="text", choices=None):
    return client.post("/api/task-fields", json={"label": label, "type": kind, "choices": choices}).json()["field"]


def test_make_change_and_remove_a_field(client):
    cost = field(client, "Cost", "number")
    assert cost == {"key": "x_cost", "label": "Cost", "type": "number"}
    client.patch("/api/task-fields/x_cost", json={"label": "Price"})
    assert client.get("/api/state").json()["task_fields"] == [{"key": "x_cost", "label": "Price", "type": "number"}]
    client.delete("/api/task-fields/x_cost")
    assert client.get("/api/state").json()["task_fields"] == []


def test_values_on_a_task_by_type(client):
    task = make(client)
    field(client, "Cost", "number")
    field(client, "Supplier")
    field(client, "Quote by", "date")
    field(client, "Stage", "select", "Asked, Quoted, Booked")
    field(client, "Quote", "url")
    got = client.patch(f"/api/items/{task['id']}", json={"fields": {
        "x_cost": "1250.5", "x_supplier": "  Bunnings ", "x_quote_by": "2027-01-15", "x_stage": "Quoted", "x_quote": "https://example.com/q"}}).json()["item"]["fields"]
    assert got == {"x_cost": 1250.5, "x_supplier": "Bunnings", "x_quote_by": "2027-01-15", "x_stage": "Quoted", "x_quote": "https://example.com/q"}
    got = client.patch(f"/api/items/{task['id']}", json={"fields": {"x_supplier": ""}}).json()["item"]["fields"]
    assert "x_supplier" not in got and got["x_cost"] == 1250.5  # one value changes, the rest stay


def test_a_wrong_value_is_refused(client):
    task = make(client)
    field(client, "Cost", "number")
    field(client, "Stage", "select", "Asked, Quoted")
    field(client, "Quote by", "date")
    field(client, "Quote", "url")
    for bad in ({"x_cost": "lots"}, {"x_stage": "Maybe"}, {"x_quote_by": "soon"}, {"x_quote": "javascript:alert(1)"}, {"x_nope": "1"}):
        assert client.patch(f"/api/items/{task['id']}", json={"fields": bad}).status_code == 422, bad


def test_a_repeat_carries_its_values(client):
    task = make(client, "Pay the strata")
    field(client, "Amount", "number")
    client.patch(f"/api/items/{task['id']}", json={"fields": {"x_amount": 640}, "repeat": {"every": 1, "unit": "month"}})
    client.post(f"/api/items/{task['id']}/complete")
    [nxt] = [i for i in client.get("/api/state").json()["items"] if i["title"] == "Pay the strata" and i["status"] == "open"]
    assert nxt["fields"] == {"x_amount": 640}
