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
    assert first == {"things_added": 4, "things_updated": 0, "ties": 1, "tasks_added": 3, "files_added": 0}
    again = client.post("/api/register/import", json=payload).json()["result"]
    assert again["things_added"] == 0 and again["tasks_added"] == 0
    state = client.get("/api/state").json()
    assert len(state["register"]["things"]) == 4
    clean = next(i for i in state["items"] if i["title"] == "Clean coils")
    assert clean["due"] == "2026-12-20" and clean["thing_id"] is not None
    assert any(c["kind"] == "parent" for c in clean["connections"])
    # a later import that only adds details and files leaves places alone
    more = client.post("/api/register/import", json={"things": [{"ref": "recFridge", "details": {"leaf_colour": "n/a"}}],
                                                      "files": [{"thing": "recFridge", "name": "Manual", "kind": "Manual",
                                                                 "airtable_url": "https://airtable.com/a/b/recFridge"}]}).json()["result"]
    assert more["files_added"] == 1
    state = client.get("/api/state").json()
    fridge = next(t for t in state["register"]["things"] if t["name"] == "Fridge")
    assert fridge["parent_id"] is not None and fridge["details"]["width"] == 70 and fridge["details"]["leaf_colour"] == "n/a"
    assert state["register"]["files"][0]["kind"] == "Manual"


def test_own_fields(client):
    state = client.post("/api/register/fields", json={"label": "Paint colour", "type": "text"}).json()
    assert state["field"]["key"] == "x_paint_colour"
    assert client.post("/api/register/fields", json={"label": "Paint colour"}).json()["field"]["key"] == "x_paint_colour_2"
    thing = client.post("/api/things", json={"name": "Wall", "details": {"x_paint_colour": "Natural White", "x_bad key": 1}}).json()["thing"]
    assert thing["details"] == {"x_paint_colour": "Natural White"}
    client.patch("/api/register/fields/x_paint_colour", json={"label": "Colour"})
    f = client.post("/api/register/fields", json={"label": "Room use", "type": "select", "choices": "Sleep, Work, Sleep, "}).json()["field"]
    assert f["choices"] == ["Sleep", "Work"]
    client.patch(f"/api/register/fields/{f['key']}", json={"choices": ["Work", "Play"]})
    state = client.patch("/api/register/columns/supplier", json={"label": "Bought from"}).json()
    assert state["register"]["labels"] == {"supplier": "Bought from"}
    assert client.patch("/api/register/columns/nope", json={"label": "x"}).status_code == 404
    client.delete(f"/api/register/fields/{f['key']}")
    state = client.delete("/api/register/fields/x_paint_colour_2").json()
    assert [f["label"] for f in state["register"]["fields"]] == ["Colour"]


def test_files_go_to_airtable(client, app):
    import base64, json
    import httpx
    from app.airtable import Airtable
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, request.url.host, request.url.path, json.loads(request.content or b"null")))
        if request.url.path.endswith("/tables"):
            return httpx.Response(200, json={"tables": [
                {"id": "tblFiles", "name": "Files", "primaryFieldId": "fldName", "fields": [
                    {"id": "fldName", "name": "Name"}, {"id": "fldFile", "name": "File"}, {"id": "fldType", "name": "Type"},
                    {"id": "fldDate", "name": "Date Added"}, {"id": "fldRec", "name": "Stimworld record"},
                    {"id": "fldAsset", "name": "Asset"}, {"id": "fldPlant", "name": "Plant"}]},
                {"id": "tblAssets", "name": "Assets", "primaryFieldId": "fldAN", "fields": [{"id": "fldSt", "name": "Status"}]}]})
        if request.url.path == "/v0/appTEST/tblAssets":
            return httpx.Response(200, json={"id": "recAsset"})
        if request.url.path == "/v0/appTEST/tblFiles":
            return httpx.Response(200, json={"id": "recFile1"})
        return httpx.Response(200, json={"id": "recFile1"})

    engine = app.state.engine
    assert client.post("/api/files", json={"owner": "thing:1", "data": "eA=="}).status_code == 422  # no Airtable yet
    engine.files.airtable = Airtable("tok", "appTEST", transport=httpx.MockTransport(handler))
    thing = client.post("/api/things", json={"name": "Dryer"}).json()["thing"]
    body = {"owner": f"thing:{thing['id']}", "kind": "Receipt", "filename": "r.jpg", "content_type": "image/jpeg",
            "data": base64.b64encode(b"jpegbytes").decode(), "thumb": base64.b64encode(b"tiny").decode()}
    state = client.post("/api/files", json=body).json()
    f = state["file"]
    assert f["url"] == "https://airtable.com/appTEST/tblFiles/recFile1" and f["thumb"] and f["kind"] == "Receipt"
    created = next(c for c in calls if c[2] == "/v0/appTEST/tblFiles")[3]["fields"]
    assert created["fldRec"] == f"thing:{thing['id']}" and created["fldAsset"] == ["recAsset"] and created["fldType"] == "Receipt"
    upload = next(c for c in calls if c[1] == "content.airtable.com")
    assert upload[2] == "/v0/appTEST/recFile1/fldFile/uploadAttachment" and upload[3]["file"] == body["data"]
    dryer = next(t for t in state["register"]["things"] if t["id"] == thing["id"])
    assert dryer["details"]["airtable_record"] == "recAsset"
    assert client.get(f"/api/files/{f['id']}/thumb").content == b"tiny"
    photo = client.post("/api/files", json={**body, "kind": "Photo"}).json()["file"]
    assert sum(1 for c in calls if c[2] == "/v0/appTEST/tblAssets") == 1  # the Asset is made once
    lamp = client.post("/api/things", json={"name": "Lamp"}).json()["thing"]
    r = client.post("/api/files", json={**body, "owner": f"thing:{lamp['id']}", "kind": "Photo"})
    assert r.status_code == 200, r.text
    assert sum(1 for c in calls if c[2] == "/v0/appTEST/tblAssets") == 2  # a photo makes one too
    state = client.delete(f"/api/files/{photo['id']}").json()
    assert len(state["register"]["files"]) == 2


def test_plant_guides_once(client, app):
    import httpx
    from app.airtable import Airtable
    import asyncio
    run = asyncio.run

    def handler(request):
        if request.url.path.endswith("/tables"):
            return httpx.Response(200, json={"tables": [{"id": "tblP", "name": "Plants", "primaryFieldId": "fldB",
                                                         "fields": [{"id": "fldG", "name": "Auto-generated Plant Information"}]}]})
        return httpx.Response(200, json={"records": [{"id": "recPlant", "fields": {"fldG": {"state": "generated", "value": "Prune after flowering."}}}]})

    client.post("/api/register/import", json={"things": [{"ref": "recPlant", "kind": "plant", "name": "Bottlebrush"}]})
    files = app.state.engine.files
    files.airtable = Airtable("tok", "appTEST", transport=httpx.MockTransport(handler))
    assert run(files.pull_plant_guides()) == 1
    assert run(files.pull_plant_guides()) == 0
    plant = client.get("/api/state").json()["register"]["things"][0]
    assert plant["details"]["care_guide"] == "Prune after flowering."


def test_saved_views(client):
    v = client.post("/api/register/views", json={"name": "Garden", "setup": {"mode": "table", "group": "room"}}).json()["view"]
    client.patch(f"/api/register/views/{v['id']}", json={"setup": {"mode": "tree"}})
    state = client.get("/api/state").json()
    assert state["register"]["views"] == [{"id": v["id"], "name": "Garden", "setup": {"mode": "tree"}}]
    assert client.post("/api/register/views", json={"setup": {}}).status_code == 422
    client.delete(f"/api/register/views/{v['id']}")
    assert client.get("/api/state").json()["register"]["views"] == []


def test_rules(client, clock):
    yard = client.post("/api/things", json={"kind": "zone", "name": "Front yard"}).json()["thing"]
    shrub = client.post("/api/things", json={"kind": "plant", "name": "Bottlebrush", "parent_id": yard["id"]}).json()["thing"]
    dryer = client.post("/api/things", json={"name": "Dryer", "details": {"warranty_expiry": "2026-12-20"}}).json()["thing"]
    # warranty: added once, due the day it ends
    state = client.post("/api/rules", json={"name": "Warranty", "when": "warranty", "days_before": 30,
                                            "task": {"title": "Warranty ends for {thing} on {date}"}}).json()
    assert state["made"] == 1
    w = next(i for i in state["items"] if i["title"].startswith("Warranty ends for Dryer"))
    assert w["due"] == "2026-12-20" and w["thing_id"] == dryer["id"]
    here = client.app.state.engine.work.connections.for_end(("thing", dryer["id"]), ["where"])
    assert [e["other"]["id"] for e in here] == [w["id"]]  # in the connections list too, as its main place
    assert client.patch(f"/api/rules/{state['rule']['id']}", json={"days_before": 40}).json()["made"] == 0
    # repeat: completing a task in the yard adds the same task a year on, once
    r = client.post("/api/rules", json={"name": "Repeat", "when": "task_done", "match": {"where": yard["id"], "title": "prune"},
                                        "task": {"copy": True, "in": 1, "unit": "years"}}).json()["rule"]
    item = client.post("/api/items", json={"title": "Prune bottlebrush"}).json()["item"]
    client.post(f"/api/items/{item['id']}/where", json={"thing_id": shrub["id"]})
    client.post(f"/api/items/{item['id']}/complete")
    client.post(f"/api/items/{item['id']}/reopen")
    state = client.post(f"/api/items/{item['id']}/complete").json()
    nxt = [i for i in state["items"] if i["title"] == "Prune bottlebrush" and i["status"] == "open"]
    assert len(nxt) == 1 and nxt[0]["due"] == "2027-12-07" and nxt[0]["thing_id"] == shrub["id"]
    other = client.post("/api/items", json={"title": "Prune the rose"}).json()["item"]
    state = client.post(f"/api/items/{other['id']}/complete").json()
    assert not [i for i in state["items"] if i["title"] == "Prune the rose" and i["status"] == "open"]  # not in the yard
    # lent and status
    client.post("/api/rules", json={"name": "Lent", "when": "lent", "task": {"title": "Get {thing} back from {person}", "in": 2, "unit": "weeks"}})
    client.post("/api/rules", json={"name": "Sell", "when": "status", "match": {"status": "sell"}, "task": {"title": "List {thing} for sale"}})
    sam = client.post("/api/things", json={"kind": "person", "name": "Sam"}).json()["thing"]
    state = client.post("/api/ties", json={"kind": "lent_to", "from_id": dryer["id"], "to_id": sam["id"]}).json()
    lent = next(i for i in state["items"] if i["title"] == "Get Dryer back from Sam")
    assert lent["due"] == "2026-12-21"
    state = client.patch(f"/api/things/{dryer['id']}", json={"status": "sell"}).json()
    assert any(i["title"] == "List Dryer for sale" for i in state["items"])
    assert len(state["rules"]) == 4
    client.delete(f"/api/rules/{r['id']}")
    assert len(client.get("/api/state").json()["rules"]) == 3


def test_import_keeps_going_past_odd_links(client):
    """Airtable links were free text: a bare domain gains https://, anything else unsafe is left out."""
    payload = {"things": [
        {"ref": "recA", "kind": "thing", "name": "Drill", "details": {"link": "www.bunnings.com.au/drill"}},
        {"ref": "recB", "kind": "thing", "name": "Saw", "details": {"link": "javascript:alert(1)", "supplier": "Ozito"}},
        {"ref": "recC", "kind": "thing", "name": "Sander", "details": {"link": "https://example.com/s"}}]}
    r = client.post("/api/register/import", json=payload)
    assert r.status_code == 200
    things = {t["name"]: t for t in client.get("/api/state").json()["register"]["things"]}
    assert things["Drill"]["details"]["link"] == "https://www.bunnings.com.au/drill"
    assert "link" not in things["Saw"]["details"] and things["Saw"]["details"]["supplier"] == "Ozito"
    assert things["Sander"]["details"]["link"] == "https://example.com/s"
