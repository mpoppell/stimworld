"""Connect (one search box) and the outline, over the API."""


def new_task(client, title, **kw):
    return client.post("/api/items", json={"title": title, **kw}).json()["item"]


def new_thing(client, name, **kw):
    return client.post("/api/things", json={"name": name, **kw}).json()["thing"]


def connect(client, a, b, kind=None):
    body = {"a": a, "b": b, **({"kind": kind} if kind else {})}
    r = client.post("/api/connections", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def search(client, frm, q=""):
    return client.get("/api/connect/search", params={"from": frm, "q": q}).json()


def test_search_finds_tasks_things_and_meetings(client):
    fence = new_task(client, "Paint the fence")
    new_task(client, "Buy primer")
    new_thing(client, "Primer tin")
    client.post("/api/meetings", json={"title": "Primer chat with Sam"})
    found = search(client, f"task:{fence['id']}", "prim")["results"]
    assert sorted((r["kind"], r["title"]) for r in found) == [
        ("meeting", "Primer chat with Sam"), ("task", "Buy primer"), ("thing", "Primer tin")]
    assert all(set(r) >= {"kind", "id", "title", "sub"} for r in found)


def test_search_leaves_out_itself_and_gone_tasks(client):
    fence = new_task(client, "Paint the fence")
    old = new_task(client, "Paint the shed")
    client.post(f"/api/items/{old['id']}/delete")
    assert search(client, f"task:{fence['id']}", "paint")["results"] == []


def test_search_offers_to_create_when_nothing_fits(client):
    fence = new_task(client, "Paint the fence")
    out = search(client, f"task:{fence['id']}", "Trip to Bunnings")
    assert out["results"] == []
    assert out["create"] == [{"new": "task", "title": "Trip to Bunnings"}, {"new": "thing", "title": "Trip to Bunnings"},
                             {"new": "meeting", "title": "Trip to Bunnings"}]
    assert search(client, f"task:{fence['id']}", "")["create"] == []


def test_short_query_gives_near_and_recent_only(client, engine):
    garage = new_thing(client, "Garage", kind="room")
    shed = new_thing(client, "Shed", kind="room")
    for i in range(30):
        new_thing(client, f"Shed box {i}", parent_id=shed["id"])
    drill = new_thing(client, "Drill", parent_id=garage["id"])
    job = new_task(client, "Drill the holes")
    client.post(f"/api/items/{job['id']}/where", json={"thing_id": garage["id"]})
    out = search(client, f"task:{job['id']}", "")["results"]
    assert len(out) <= 20
    assert out[0]["title"] in ("Garage", "Drill") and {"Garage", "Drill"} <= {r["title"] for r in out[:2]}
    assert any(r["id"] == drill["id"] for r in search(client, f"task:{job['id']}", "d")["results"])


def test_create_and_connect_in_one_call(client):
    trip = new_task(client, "Trip to Bunnings")
    out = connect(client, {"kind": "task", "id": trip["id"]}, {"new": "thing", "title": "Primer"}, kind="get")
    primer = out["created"]
    assert primer["kind"] == "thing" and primer["title"] == "Primer"
    thing = next(t for t in client.get("/api/state").json()["register"]["things"] if t["id"] == primer["id"])
    assert thing["status"] == "wishlist"
    item = next(i for i in out["items"] if i["id"] == trip["id"])
    assert [e["other"]["title"] for e in item["to_get"]] == ["Primer"]


def test_connected_is_the_default_and_a_task_pair_shows_in_the_panel(client):
    a, b = new_task(client, "Paint the fence"), new_task(client, "Hang the gate")
    out = connect(client, {"kind": "task", "id": a["id"]}, {"kind": "task", "id": b["id"]})
    assert out["connection"]["kind"] == "connected"
    item = next(i for i in out["items"] if i["id"] == a["id"])
    assert [(c["kind"], c["title"]) for c in item["connections"]] == [("linked", "Hang the gate")]


def test_tick_and_remove_over_the_api(client):
    trip = new_task(client, "Trip to Bunnings")
    out = connect(client, {"kind": "task", "id": trip["id"]}, {"new": "thing", "title": "Primer"}, kind="get")
    cid = out["connection"]["id"]
    ticked = client.patch(f"/api/connections/{cid}", json={"ticked": True}).json()
    assert ticked["all_got"] is True
    assert client.delete(f"/api/connections/{cid}").status_code == 200
    item = next(i for i in client.get("/api/state").json()["items"] if i["id"] == trip["id"])
    assert item["to_get"] == []


def test_wrong_ends_are_refused_plainly(client):
    a, b = new_task(client, "A"), new_task(client, "B")
    r = client.post("/api/connections", json={"a": {"kind": "task", "id": a["id"]}, "b": {"kind": "task", "id": b["id"]},
                                              "kind": "where"})
    assert r.status_code == 422 and "can't be connected that way" in r.json()["detail"]


def test_outline_groups_with_counts_and_inside(client):
    clear = new_task(client, "Clear skin")
    talk = new_task(client, "Talk about seeing a dermatologist")
    client.post("/api/links", json={"kind": "subtask", "item": talk["id"], "target": clear["id"]})
    derm = client.post("/api/meetings", json={"title": "Dermatologist appointment"}).json()["meeting"]
    connect(client, {"kind": "task", "id": clear["id"]}, {"kind": "meeting", "id": derm["id"]}, kind="dependency")
    connect(client, {"kind": "meeting", "id": derm["id"]}, {"new": "thing", "title": "Doxycycline"})
    connect(client, {"kind": "meeting", "id": derm["id"]}, {"new": "task", "title": "Use the new cleanser"})
    top = client.get(f"/api/outline/task/{clear['id']}").json()
    assert top["top"]["title"] == "Clear skin"
    assert [(g["label"], g["count"]) for g in top["groups"]] == [("Subtasks", 1), ("Waiting on", 1)]
    waiting = top["groups"][1]["rows"][0]
    assert waiting["end"]["title"] == "Dermatologist appointment" and waiting["end"]["sub"] == "Not booked yet"
    assert waiting["inside"] == 2  # its two connections, not counting Clear skin
    level = client.get(f"/api/outline/meeting/{derm['id']}", params={"from": f"task:{clear['id']}"}).json()
    assert [(g["label"], sorted(r["end"]["title"] for r in g["rows"])) for g in level["groups"]] == [
        ("Connected", ["Doxycycline", "Use the new cleanser"])]


def test_outline_for_a_place_lists_whats_inside_first(client):
    garage = new_thing(client, "Garage", kind="room")
    new_thing(client, "Drill", parent_id=garage["id"])
    job = new_task(client, "Sweep")
    client.post(f"/api/items/{job['id']}/where", json={"thing_id": garage["id"]})
    out = client.get(f"/api/outline/thing/{garage['id']}").json()
    assert [(g["label"], [r["end"]["title"] for r in g["rows"]]) for g in out["groups"]] == [
        ("Inside", ["Drill"]), ("Here", ["Sweep"])]


def test_outline_loop_says_shown_above(client):
    a, b, c = new_task(client, "A"), new_task(client, "B"), new_thing(client, "C")
    connect(client, {"kind": "task", "id": a["id"]}, {"kind": "task", "id": b["id"]})
    connect(client, {"kind": "task", "id": b["id"]}, {"kind": "thing", "id": c["id"]})
    connect(client, {"kind": "thing", "id": c["id"]}, {"kind": "task", "id": a["id"]})
    out = client.get(f"/api/outline/thing/{c['id']}",
                     params={"from": f"task:{b['id']}", "seen": f"task:{a['id']},task:{b['id']}"}).json()
    rows = [r for g in out["groups"] for r in g["rows"]]
    assert [(r["end"]["title"], r.get("shown_above", False)) for r in rows] == [("A", True)]


def test_make_a_thing_from_a_task_over_the_api(client):
    screws = new_task(client, "Buy screws")
    out = client.post(f"/api/things/from-task/{screws['id']}").json()
    assert out["thing"]["name"] == "Buy screws" and out["thing"]["status"] == "wishlist"


def test_match_a_meeting_over_the_api(client, engine):
    derm = client.post("/api/meetings", json={"title": "Dermatologist appointment"}).json()["meeting"]
    event = {"id": "calendar.pops:d1:2027-02-10", "calendar": "calendar.pops", "title": "Dermatology",
             "start": "2027-02-10T10:30:00+11:00", "end": "2027-02-10T11:00:00+11:00", "all_day": False}
    engine.work.meetings.ahead = [event]
    assert [s["title"] for s in client.get(f"/api/meetings/{derm['id']}").json()["suggestions"]] == ["Dermatology"]
    m = client.post(f"/api/meetings/{derm['id']}/match", json={"event_id": event["id"], "every": False}).json()["meeting"]
    assert m["start"] == event["start"]


def test_meeting_for_a_calendar_event(client, engine):
    one = {"id": "calendar.wrk:su:2027-01-05", "calendar": "calendar.wrk", "title": "Stand-up",
           "start": "2027-01-05T09:00:00+11:00", "end": "2027-01-05T09:15:00+11:00", "all_day": False}
    engine.agenda.events = [one]
    a = client.post("/api/meetings", json={"event_id": one["id"], "every": True}).json()["meeting"]
    b = client.post("/api/meetings", json={"event_id": one["id"], "every": True}).json()["meeting"]
    assert a["id"] == b["id"] and a["series_key"] == "calendar.wrk:su"
    assert engine.agenda.events[0]["series_meeting"] == a["id"]  # the agenda knows straight away
    only = client.post("/api/meetings", json={"event_id": one["id"], "every": False}).json()["meeting"]
    assert only["id"] != a["id"] and only["event_key"] == one["id"]
    gone = client.post("/api/meetings", json={"event_id": "calendar.wrk:nope:x"})
    assert gone.status_code == 422


def test_the_new_end_can_be_on_either_side(client):
    primer = new_thing(client, "Primer", status="wishlist")
    out = connect(client, {"new": "task", "title": "Trip to Mitre 10"}, {"kind": "thing", "id": primer["id"]}, kind="get")
    assert out["created"]["title"] == "Trip to Mitre 10"
    trip = next(i for i in out["items"] if i["id"] == out["created"]["id"])
    assert [e["other"]["title"] for e in trip["to_get"]] == ["Primer"]


def test_ticking_a_task_to_get_completes_it_the_usual_way(client, engine):
    trip = new_task(client, "Trip to Bunnings")
    out = connect(client, {"kind": "task", "id": trip["id"]}, {"new": "task", "title": "Buy screws"}, kind="get")
    screws = out["created"]["id"]
    client.post("/api/timer/start", json={"mode": "timer", "item_id": screws})
    assert engine.timer.state and engine.timer.state.get("item_id") == screws
    client.patch(f"/api/connections/{out['connection']['id']}", json={"ticked": True})
    assert engine.work.item(screws)["status"] == "done"
    assert not engine.timer.state  # its timer stops, as completing it anywhere else does
    client.patch(f"/api/connections/{out['connection']['id']}", json={"ticked": False})
    assert engine.work.item(screws)["status"] == "open"
