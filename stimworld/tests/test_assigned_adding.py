"""Assigned accounts add tasks and connect them to what they can see; the people who see what it's connected to see it too."""

from .test_access_levels import house  # noqa: F401  (a fixture)


def titles(state):
    return sorted(i["title"] for i in state["items"])


def outline(client, kind, ident):
    data = client.get(f"/api/outline/{kind}/{ident}").json()
    return sorted(r["end"]["title"] for g in data.get("groups", []) for r in g["rows"])


def add(client, title):
    r = client.post("/api/items", json={"title": title, "planned_day": "2026-12-08"})
    assert r.status_code == 200, r.text
    return r.json()["item"]


def test_an_assigned_account_adds_a_task_of_its_own(house):
    em, pops = house["em"], house["pops"]
    food = add(em, "Buy fish food")
    assert "Buy fish food" in titles(em.get("/api/state").json())
    mine = next(i for i in pops.get("/api/state").json()["items"] if i["id"] == food["id"])
    assert mine["assigned"] == ["u-em"]
    assert em.patch(f"/api/items/{food['id']}", json={"planned_day": "2026-12-09"}).status_code == 200


def test_quick_add_works_for_it_too(house):
    em = house["em"]
    r = em.post("/api/quick-add", json={"text": "Rinse the bowl > Feed the cat"})
    assert r.status_code == 200, r.text
    assert "Rinse the bowl" in titles(em.get("/api/state").json())


def test_it_connects_its_task_only_to_what_it_sees(house):
    em = house["em"]
    food = add(em, "Buy fish food")
    a = {"kind": "task", "id": food["id"]}
    assert em.post("/api/connections", json={"kind": "connected", "a": a, "b": {"kind": "thing", "id": house["bowl"]["id"]}}).status_code == 200
    assert em.post("/api/connections", json={"kind": "connected", "a": a, "b": {"kind": "thing", "id": house["diary"]["id"]}}).status_code == 403
    assert em.post("/api/connections", json={"kind": "connected", "a": a, "b": {"kind": "thing", "id": house["medicine"]["id"]}}).status_code == 403
    assert outline(em, "task", food["id"]) == ["Cat bowl"]


def test_search_finds_only_what_it_sees_and_offers_nothing_new(house):
    em = house["em"]
    found = em.get(f"/api/connect/search?from=task:{house['mine']['id']}&q=cat").json()
    names = {r["title"] for r in found["results"]}
    assert "Cat bowl" in names and "Cat medicine" not in names and "Pops's diary" not in names
    assert found["create"] == []


def test_whoever_sees_what_its_connected_to_sees_it(house):
    pops, em, guest = house["pops"], house["em"], house["new"]
    pops.patch("/api/accounts/u-new", json={"level": "assigned"})
    walk = pops.post("/api/items", json={"title": "Walk the dog"}).json()["item"]
    pops.post("/api/connections", json={"kind": "connected", "a": {"kind": "task", "id": walk["id"]}, "b": {"kind": "thing", "id": house["bowl"]["id"]}})
    pops.post("/api/assign", json={"kind": "task", "id": walk["id"], "accounts": ["u-new"]})
    assert "Buy fish food" not in outline(guest, "thing", house["bowl"]["id"])
    food = add(em, "Buy fish food")
    em.post("/api/connections", json={"kind": "connected", "a": {"kind": "task", "id": food["id"]}, "b": {"kind": "thing", "id": house["bowl"]["id"]}})
    assert "Buy fish food" in outline(guest, "thing", house["bowl"]["id"])
    assert guest.get(f"/api/outline/task/{food['id']}").status_code == 200
    assert "Buy fish food" not in titles(guest.get("/api/state").json())  # its own lists stay its own tasks


def test_a_task_pops_adds_isnt_shared_this_way(house):
    pops, em = house["pops"], house["em"]
    plan = pops.post("/api/items", json={"title": "Pops's bowl plan"}).json()["item"]
    pops.post("/api/connections", json={"kind": "connected", "a": {"kind": "task", "id": plan["id"]}, "b": {"kind": "thing", "id": house["bowl"]["id"]}})
    assert "Pops's bowl plan" not in outline(em, "thing", house["bowl"]["id"])


def test_health_never_leaks_through_it(house):
    pops, em, guest = house["pops"], house["em"], house["new"]
    pops.patch("/api/accounts/u-new", json={"level": "assigned"})
    food = add(em, "Buy fish food")
    pops.post("/api/connections", json={"kind": "connected", "a": {"kind": "task", "id": food["id"]}, "b": {"kind": "thing", "id": house["medicine"]["id"]}})
    assert "Cat medicine" not in outline(em, "task", food["id"])
    assert "Buy fish food" not in str(guest.get("/api/state").json())
    assert guest.get(f"/api/outline/task/{food['id']}").status_code == 403


def test_quick_add_preview_names_no_task_it_cant_see(house):
    em = house["em"]
    seen = em.post("/api/quick-add/preview", json={"text": "Rinse > Feed the cat"}).json()["parent"]
    assert seen["id"] == house["mine"]["id"]
    hidden = em.post("/api/quick-add/preview", json={"text": "Peek > Pops's sec"}).json()["parent"]
    assert hidden == {"title": "Pops's sec", "id": None, "new": True}
