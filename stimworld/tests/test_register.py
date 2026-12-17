def test_register_tree_ties_and_where(client):
    home = client.post("/api/things", json={"kind": "home", "name": "Unit 1"}).json()["thing"]
    room = client.post("/api/things", json={"kind": "room", "name": "Garage", "parent_id": home["id"]}).json()["thing"]
    bike = client.post("/api/things", json={"name": "eBike", "parent_id": room["id"],
                                             "details": {"cost": "2298", "supplier": "Lekker", "bogus": 1}}).json()["thing"]
    assert bike["details"] == {"cost": 2298.0, "supplier": "Lekker"}
    assert client.patch(f"/api/things/{home['id']}", json={"parent_id": bike["id"]}).status_code == 422
    hub = client.post("/api/things", json={"name": "Hub", "parent_id": room["id"]}).json()["thing"]
    state = client.post("/api/ties", json={"kind": "connects_via", "from_id": bike["id"], "to_id": hub["id"]}).json()
    assert state["register"]["ties"][0]["kind"] == "connects_via"
    assert client.post("/api/ties", json={"kind": "member_of", "from_id": bike["id"], "to_id": hub["id"]}).status_code == 422
    item = client.post("/api/items", json={"title": "Fix chain"}).json()["item"]
    item = client.post(f"/api/items/{item['id']}/where", json={"thing_id": bike["id"]}).json()["item"]
    assert item["thing_id"] == bike["id"]
    state = client.delete(f"/api/things/{room['id']}").json()
    by = {t["name"]: t for t in state["register"]["things"]}
    assert by["eBike"]["parent_id"] == home["id"] and "Garage" not in by


def test_import_is_repeatable(client):
    payload = {
        "things": [{"ref": "recHome", "kind": "home", "name": "Unit 1"},
                   {"ref": "recRoom", "kind": "room", "name": "Kitchen", "parent": "recHome"},
                   {"ref": "recFridge", "kind": "thing", "name": "Fridge", "parent": "recRoom", "details": {"width": 70}},
                   {"ref": "recHub", "kind": "thing", "name": "Hub", "parent": "recRoom"}],
        "ties": [{"kind": "connects_via", "from": "recFridge", "to": "recHub"}],
        "tasks": [{"ref": "recP", "title": "Kitchen jobs", "where": "recRoom", "importance": "high"},
                  {"ref": "recT", "title": "Clean coils", "where": "recFridge", "parent": "recP", "due": "2026-12-20"},
                  {"ref": "recD", "title": "Old job", "done": True, "completed_at": "2026-01-02T10:00:00+11:00"}],
    }
    first = client.post("/api/register/import", json=payload).json()["result"]
    assert first == {"things_added": 4, "things_updated": 0, "ties": 1, "tasks_added": 3}
    again = client.post("/api/register/import", json=payload).json()["result"]
    assert again["things_added"] == 0 and again["tasks_added"] == 0
    state = client.get("/api/state").json()
    assert len(state["register"]["things"]) == 4
    clean = next(i for i in state["items"] if i["title"] == "Clean coils")
    assert clean["due"] == "2026-12-20" and clean["thing_id"] is not None
    assert any(c["kind"] == "parent" for c in clean["connections"])
