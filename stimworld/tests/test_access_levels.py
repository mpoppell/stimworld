"""Every level against every way in, reads and changes: Everything (Pops), Assigned (Em), Nothing (anyone new)."""

import pytest
from fastapi.testclient import TestClient

from .conftest import POPS

INGRESS = ("172.30.32.2", 50000)
EM = {"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}
NEW = {"X-Remote-User-Id": "u-new", "X-Remote-User-Display-Name": "New"}


@pytest.fixture
def house(app):
    pops = TestClient(app, client=INGRESS, headers=POPS)
    pops.get("/api/state")  # Pops opens Stimworld first, so gets Everything
    em, new = TestClient(app, client=INGRESS, headers=EM), TestClient(app, client=INGRESS, headers=NEW)
    em.get("/api/state")
    new.get("/api/state")
    pops.patch("/api/accounts/u-em", json={"level": "assigned"})
    add = lambda title: pops.post("/api/items", json={"title": title, "description": f"notes for {title}"}).json()["item"]
    mine, near, secret, vet = add("Feed the cat"), add("Buy cat food"), add("Pops's secret"), add("Book the vet")
    thing = lambda name: pops.post("/api/things", json={"kind": "thing", "name": name}).json()["thing"]
    bowl, medicine, diary = thing("Cat bowl"), thing("Cat medicine"), thing("Pops's diary")
    for kind, ident in (("thing", medicine["id"]), ("task", vet["id"])):
        assert pops.post("/api/health", json={"kind": kind, "id": ident, "health": True}).status_code == 200
    connect = lambda a, b: pops.post("/api/connections", json={"kind": "connected", "a": a, "b": b})
    for other in ({"kind": "thing", "id": bowl["id"]}, {"kind": "thing", "id": medicine["id"]},
                  {"kind": "task", "id": near["id"]}, {"kind": "task", "id": vet["id"]}):
        assert connect({"kind": "task", "id": mine["id"]}, other).status_code == 200
    connect({"kind": "task", "id": secret["id"]}, {"kind": "thing", "id": diary["id"]})
    assert pops.post("/api/assign", json={"kind": "task", "id": mine["id"], "accounts": ["u-em"]}).status_code == 200
    return {"pops": pops, "em": em, "new": new, "mine": mine, "near": near, "secret": secret, "vet": vet,
            "bowl": bowl, "medicine": medicine, "diary": diary, "app": app}


def titles(state):
    return sorted(i["title"] for i in state["items"])


def ends(outline):
    return {(r["end"]["kind"], r["end"]["id"]) for g in outline["groups"] for r in g["rows"]}


# ----- Nothing -----

def test_nothing_gets_an_empty_state_and_no_other_door(house):
    new = house["new"]
    s = new.get("/api/state").json()
    assert s["viewer"]["level"] == "nothing" and s["items"] == [] and s["register"]["things"] == []
    for method, path, body in [("POST", "/api/items", {"title": "x"}), ("GET", f"/api/outline/task/{house['mine']['id']}", None),
                               ("GET", f"/api/connect/search?from=task:{house['mine']['id']}", None),
                               ("PATCH", "/api/settings", {"work_start": "08:00"}), ("GET", "/api/game", None), ("GET", "/api/game/replay", None),
                               ("POST", f"/api/items/{house['mine']['id']}/complete", None)]:
        assert new.request(method, path, json=body).status_code == 403, path


def test_ingress_without_an_account_gets_nothing(house):
    s = TestClient(house["app"], client=INGRESS).get("/api/state").json()
    assert s["viewer"]["level"] == "nothing" and s["items"] == []


def test_account_headers_from_outside_ingress_arent_believed(house):
    r = TestClient(house["app"], client=("192.168.1.50", 1234), headers=POPS).get("/api/state")
    assert r.status_code == 403


# ----- Assigned -----

def test_assigned_sees_its_tasks_and_one_connection_away_but_no_health(house):
    s = house["em"].get("/api/state").json()
    assert titles(s) == ["Feed the cat"]  # the task one connection away shows only in its connections
    assert sorted(t["name"] for t in s["register"]["things"]) == ["Cat bowl"]
    assert s["accounts"] == [] and s["settings"]["notify_targets"] == []


def test_assigned_outline_shows_only_what_it_may_see(house):
    em, h = house["em"], house
    out = em.get(f"/api/outline/task/{h['mine']['id']}").json()
    assert ends(out) == {("thing", h["bowl"]["id"]), ("task", h["near"]["id"])}
    assert em.get(f"/api/outline/task/{h['secret']['id']}").status_code == 403
    assert em.get(f"/api/outline/thing/{h['medicine']['id']}").status_code == 403
    assert em.get(f"/api/outline/thing/{h['diary']['id']}").status_code == 403


@pytest.mark.parametrize("method, path, body", [
    ("POST", "/api/items", {"title": "New task", "health": True}),  # it may add tasks, but only with the plain fields
    ("POST", "/api/quick-add", {"text": "Peek > Pops's secret"}),  # nor under a task it can't see
    ("POST", "/api/things", {"kind": "thing", "name": "New thing"}),
    ("GET", "/api/connect/search?from=task:{secret}&q=cat", None),
    ("POST", "/api/connections", {"kind": "connected", "a": {"kind": "task", "id": "{mine}"}, "b": {"kind": "task", "id": "{secret}"}}),
    ("POST", "/api/connections", {"kind": "connected", "a": {"kind": "task", "id": "{near}"}, "b": {"kind": "task", "id": "{vet}"}}),
    ("POST", "/api/connections", {"kind": "connected", "a": {"kind": "task", "id": "{mine}"}, "b": {"new": "thing", "title": "Fish"}}),
    ("POST", "/api/connections/1/met", {"ready": True}),
    ("POST", "/api/views", {"type": "list"}),
    ("PATCH", "/api/views/calendar", {"name": "Mine"}),
    ("DELETE", "/api/views/calendar", None),
    ("PUT", "/api/views/order", {"ids": ["calendar"]}),
    ("POST", "/api/items/{mine}/inbox", {"seen": True}),  # the inbox is for Everything accounts
    ("POST", "/api/items/bulk", {"ids": ["{mine}", "{near}"], "change": {"complete": True}}),  # a task that isn't theirs
    ("POST", "/api/items/bulk", {"ids": ["{mine}"], "change": {"importance": "high"}}),  # a change they can't make to one
    ("POST", "/api/items/bulk", {"ids": ["{mine}"], "change": {"archive": True}}),
    ("PATCH", "/api/items/{mine}", {"repeat": {"every": 1, "unit": "week"}}),
    ("PATCH", "/api/items/{near}", {"checklist": [{"text": "Not theirs"}]}),
    ("POST", "/api/task-fields", {"label": "Cost", "type": "number"}),  # fields are Everything's to make
    ("PATCH", "/api/task-fields/x_cost", {"label": "Price"}),
    ("DELETE", "/api/task-fields/x_cost", None),
    ("POST", "/api/templates", {"from": 1}),  # templates are Everything accounts' own
    ("PATCH", "/api/templates/abc", {"name": "x"}),
    ("DELETE", "/api/templates/abc", None),
    ("POST", "/api/templates/abc/use", {}),  # Repeat is Everything's to set
    ("POST", "/api/items/{near}/inbox", {"later": True}),
    ("PATCH", "/api/items/{mine}", {"title": "Renamed"}),
    ("PATCH", "/api/items/{secret}", {"planned_day": "2026-12-08"}),
    ("PATCH", "/api/items/{near}", {"planned_day": "2026-12-08"}),
    ("POST", "/api/items/{near}/complete", None),
    ("POST", "/api/items/{mine}/delete", None),
    ("POST", "/api/items/{mine}/archive", None),
    ("POST", "/api/plan", {"day": "2026-12-08", "slots": [{"item": "{secret}", "time": "10:00"}]}),
    ("PATCH", "/api/settings", {"work_start": "08:00"}),
    ("PATCH", "/api/accounts/u-em", {"level": "everything"}),
    ("POST", "/api/assign", {"kind": "task", "id": "{secret}", "accounts": ["u-em"]}),
    ("POST", "/api/health", {"kind": "task", "id": "{vet}", "health": False}),
    ("GET", "/api/activity", None), ("GET", "/api/archive", None),
    ("PUT", "/api/game/doc/layout/valley", {"x": 1}),
    ("POST", "/api/timer/start", {"mode": "timer"}),
    ("POST", "/api/blocks/{mine}/start", None), ("POST", "/api/blocks/{mine}/skip", None), ("POST", "/api/blocks/move-rest", None),
    ("POST", "/api/asana/refresh", None), ("POST", "/api/email/sync", None),
])
def test_assigned_is_refused_everything_else(house, method, path, body):
    ids = {k: house[k]["id"] for k in ("mine", "near", "secret", "vet")}
    fill = lambda v: (int(v.format(**ids)) if isinstance(v, str) and v.startswith("{") else
                      {k: fill(x) for k, x in v.items()} if isinstance(v, dict) else [fill(x) for x in v] if isinstance(v, list) else v)
    assert house["em"].request(method, path.format(**ids), json=fill(body)).status_code == 403


def test_assigned_can_plan_complete_and_reopen_its_own_task(house):
    em, mine = house["em"], house["mine"]["id"]
    assert em.patch(f"/api/items/{mine}", json={"planned_day": "2026-12-08", "description": "fed"}).status_code == 200
    assert em.post("/api/plan", json={"day": "2026-12-08", "slots": [{"item": mine, "time": "10:00"}]}).status_code == 200
    assert em.post(f"/api/items/{mine}/complete").status_code == 200
    assert em.post(f"/api/items/{mine}/reopen").status_code == 200
    assert em.patch(f"/api/items/{mine}", json={"checklist": [{"text": "Bowl", "done": True}]}).status_code == 200  # ticking its steps
    for change in ({"planned_day": "2026-12-09"}, {"unplan": True}, {"focus": True}, {"status": "waiting"}, {"complete": True}):
        assert em.post("/api/items/bulk", json={"ids": [mine], "change": change}).status_code == 200, change


def test_the_valley_shows_an_assigned_account_only_its_tasks(house):
    house["pops"].patch(f"/api/items/{house['secret']['id']}", json={"planned_day": "2026-12-07"})
    house["pops"].patch(f"/api/items/{house['mine']['id']}", json={"planned_day": "2026-12-07"})
    g = house["em"].get("/api/game").json()
    shown = str(g["tasks"]) + str(g["upcoming"])
    assert "Pops's secret" not in shown and g["wellbeing"] is None and g["meetings"] == []
    assert "Pops's secret" in str(house["pops"].get("/api/game").json()["tasks"])



def test_the_weeks_replay_shows_an_assigned_account_only_its_tasks(house):
    pops, em = house["pops"], house["em"]
    for t in ("mine", "secret", "vet"):
        pops.post(f"/api/items/{house[t]['id']}/complete")
    pops.put("/api/game/doc/layout/valley", json={"city": {"roads": [], "zones": [], "props": [{"id": 1, "kind": "lamp"}]}})
    replay = em.get("/api/game/replay").json()
    shown = str(replay["events"]) + str(replay["summary"])
    assert "Feed the cat" in shown and "Pops's secret" not in shown and "Book the vet" not in shown  # not theirs; Health
    assert not [e for e in replay["events"] if e["kind"] == "built"] and all(d["supplies"] == 0 for d in replay["days"])
    everything = str(pops.get("/api/game/replay").json())
    assert "Pops's secret" in everything and "Book the vet" in everything and "'built'" in everything


def test_each_account_arranges_its_own_task_layout_and_only_everything_sets_everyones(house):
    pops, em, new = house["pops"], house["em"], house["new"]
    assert em.put("/api/task-layout", json={"layout": [{"key": "checklist", "show": "always"}]}).status_code == 200
    assert em.put("/api/task-layout", json={"layout": [{"key": "checklist", "show": "always"}], "everyone": True}).status_code == 403
    assert new.put("/api/task-layout", json={"layout": []}).status_code == 403
    assert pops.put("/api/task-layout", json={"layout": [{"key": "planned", "show": "always"}], "everyone": True}).status_code == 200
    ems, popss = em.get("/api/state").json()["task_layout"], pops.get("/api/state").json()["task_layout"]
    assert ems["mine"][0]["key"] == "checklist" and ems["everyone"][0]["key"] == "planned"
    assert popss["mine"] is None  # Em's own stays hers
    assert em.delete("/api/task-layout").status_code == 200 and em.get("/api/state").json()["task_layout"]["mine"] is None


def test_templates_stay_with_everything_accounts(house):
    pops, em = house["pops"], house["em"]
    assert pops.post("/api/templates", json={"from": house["secret"]["id"]}).status_code == 200
    assert pops.get("/api/state").json()["templates"]
    assert em.get("/api/state").json()["templates"] == []

# ----- undo -----

def test_each_account_undoes_only_its_own_actions(house):
    em, pops = house["em"], house["pops"]
    em.post(f"/api/items/{house['mine']['id']}/complete")
    assert em.get("/api/state").json()["undo"] is not None
    assert pops.get("/api/state").json()["undo"] is None
    pops.post(f"/api/items/{house['secret']['id']}/complete")
    assert em.get("/api/state").json()["undo"] is None
    assert em.post("/api/undo").status_code == 422
    assert pops.post("/api/undo").status_code == 200


# ----- Everything -----

def test_everything_sees_all_and_who_things_are_assigned_to(house):
    s = house["pops"].get("/api/state").json()
    assert titles(s) == ["Book the vet", "Buy cat food", "Feed the cat", "Pops's secret"]
    assert {a["user_id"]: a["level"] for a in s["accounts"]} == {"u-pops": "everything", "u-em": "assigned", "u-new": "nothing"}
    assert next(i for i in s["items"] if i["title"] == "Feed the cat")["assigned"] == ["u-em"]
    assert next(i for i in s["items"] if i["title"] == "Book the vet")["health"] is True


def test_the_last_everything_account_cant_lower_itself(house):
    assert house["pops"].patch("/api/accounts/u-pops", json={"level": "nothing"}).status_code == 422


# ----- Home Assistant's own entities: what anyone may see -----

def test_home_assistants_overview_leaves_out_health(house, app, tmp_path):
    from app.companion import integration_token
    ha = TestClient(app, client=("172.30.32.1", 1234),
                    headers={"Authorization": f"Bearer {integration_token(tmp_path)}", **POPS})  # its account header is ignored
    o = ha.get("/api/integration/overview").json()
    listed = str(o["lists"]) + str(o["focus"])
    assert "Feed the cat" in listed and "Book the vet" not in listed


def test_the_timer_in_home_assistant_doesnt_name_a_health_task(house, app, tmp_path):
    from app.companion import integration_token
    house["pops"].post("/api/timer/start", json={"mode": "timer", "item_id": house["vet"]["id"]})
    ha = TestClient(app, client=("172.30.32.1", 1234), headers={"Authorization": f"Bearer {integration_token(tmp_path)}"})
    timer = ha.get("/api/integration/overview").json()["timer"]
    assert timer.get("item_title") is None and timer.get("item_id") is None


def test_a_task_in_a_home_assistant_list_cant_be_marked_health(house, engine):
    engine.db.run("UPDATE items SET source = 'ha_todo' WHERE id = ?", (house["near"]["id"],))
    r = house["pops"].post("/api/health", json={"kind": "task", "id": house["near"]["id"], "health": True})
    assert r.status_code == 422 and "to-do list" in r.json()["detail"]


def test_a_health_task_isnt_sent_to_a_home_assistant_list(house, engine):
    engine.db.run("UPDATE items SET source = 'ha_todo', extra = ? WHERE id = ?",
                  ('{"todo_entity": "todo.shopping_list", "push": "add"}', house["vet"]["id"]))
    assert house["vet"]["id"] not in [r["id"] for r in engine.todo._waiting()]


def test_home_assistant_cant_change_a_health_task(house, app, tmp_path):
    from app.companion import integration_token
    ha = TestClient(app, client=("172.30.32.1", 1234), headers={"Authorization": f"Bearer {integration_token(tmp_path)}"})
    assert ha.post("/api/integration/item", json={"id": house["vet"]["id"], "action": "delete"}).status_code == 404
    assert ha.post("/api/integration/item", json={"id": house["near"]["id"], "action": "complete"}).status_code == 200


# ----- health -----

@pytest.mark.parametrize("method, path", [("GET", "/api/health/copy"), ("POST", "/api/health/copy"), ("GET", "/api/health/owner"),
                                          ("POST", "/api/health/takeover"), ("POST", "/api/health/handback"),
                                          ("POST", "/api/health/switch-off")])
def test_only_everything_reaches_the_health_copy(house, method, path):
    assert house["em"].request(method, path).status_code == 403
    assert house["new"].request(method, path).status_code == 403


def test_the_health_copy_says_when_wellbeing_isnt_there(house):
    assert house["pops"].get("/api/health/copy").json() == {"status": None, "compare": None}
    r = house["pops"].post("/api/health/copy")
    assert r.status_code == 422 and "Wellbeing" in r.json()["detail"]


def test_only_everything_gets_health_in_its_state(house, tmp_path):
    from .test_health_view import wellbeing
    wellbeing(tmp_path)  # health.db, where the app keeps it
    health = house["pops"].get("/api/state").json()["health"]
    assert health["medicines"][0]["name"] == "Morning tablet"
    assert "health" not in house["em"].get("/api/state").json()
    assert "health" not in house["new"].get("/api/state").json()


def test_no_copy_means_health_is_empty_for_everything(house):
    assert house["pops"].get("/api/state").json()["health"] is None


from .test_health_edits import EDITS  # noqa: E402


@pytest.mark.parametrize("method, path", EDITS + [("PUT", "/api/health/settings")])
def test_only_everything_changes_health(house, method, path):
    assert house["em"].request(method, path, json={}).status_code == 403
    assert house["new"].request(method, path, json={}).status_code == 403


def test_assigned_sees_where_its_things_sit_but_cant_change_them(house):
    pops, em = house["pops"], house["em"]
    kitchen = pops.post("/api/things", json={"kind": "room", "name": "Kitchen"}).json()["thing"]
    pops.patch(f"/api/things/{house['bowl']['id']}", json={"parent_id": kitchen["id"]})
    names = sorted(t["name"] for t in em.get("/api/state").json()["register"]["things"])
    assert names == ["Cat bowl", "Kitchen"]
    assert em.patch(f"/api/things/{house['bowl']['id']}", json={"name": "Dog bowl"}).status_code == 403
    assert em.get(f"/api/outline/thing/{kitchen['id']}").status_code == 200


def test_assigned_may_add_tasks_and_connect_what_it_sees(house):
    em, mine, bowl = house["em"], house["mine"]["id"], house["bowl"]["id"]
    assert em.post("/api/items", json={"title": "Buy fish food"}).status_code == 200
    assert em.post("/api/quick-add", json={"text": "Rinse the bowl tomorrow"}).status_code == 200
    assert em.post("/api/quick-add/preview", json={"text": "Rinse the bowl"}).status_code == 200
    assert em.get(f"/api/connect/search?from=task:{mine}&q=bowl").status_code == 200
    assert em.post("/api/connections", json={"kind": "get", "a": {"kind": "task", "id": mine}, "b": {"kind": "thing", "id": bowl}}).status_code == 200


def test_assigned_completing_a_repeating_task_makes_the_next_one_theirs(house):
    pops, em, mine = house["pops"], house["em"], house["mine"]["id"]
    assert pops.patch(f"/api/items/{mine}", json={"repeat": {"every": 1, "unit": "week"}}).status_code == 200
    assert em.post(f"/api/items/{mine}/complete").status_code == 200
    nxt = [i for i in em.get("/api/state").json()["items"] if i["title"] == "Feed the cat" and i["status"] == "open"]
    assert len(nxt) == 1 and nxt[0]["id"] != mine


def test_assigned_fill_in_fields_on_their_own_tasks(house):
    pops, em, mine, near = house["pops"], house["em"], house["mine"]["id"], house["near"]["id"]
    assert pops.post("/api/task-fields", json={"label": "Cost", "type": "number"}).status_code == 200
    assert [f["key"] for f in em.get("/api/state").json()["task_fields"]] == ["x_cost"]  # they see which fields there are
    assert em.patch(f"/api/items/{mine}", json={"fields": {"x_cost": 12}}).status_code == 200
    assert em.patch(f"/api/items/{near}", json={"fields": {"x_cost": 12}}).status_code in (403, 404)


def test_appearance_is_each_accounts_own(house):
    """PUT /api/appearance: Everything and Assigned accounts save their own; Nothing accounts can't."""
    assert house["pops"].put("/api/appearance", json={"text": 1.1}).status_code == 200
    assert house["em"].put("/api/appearance", json={"space": 0.75}).status_code == 200
    assert house["new"].put("/api/appearance", json={"text": 1.1}).status_code == 403
    assert house["em"].get("/api/state").json()["appearance"]["text"] == 1


def test_assigned_sees_only_its_tasks_worked_records(house):
    pops, em = house["pops"], house["em"]
    for task in (house["mine"], house["secret"]):
        pops.post("/api/timer/start", json={"mode": "pomodoro", "item_id": task["id"]})
        pops.post("/api/timer/stop")
    assert {w["item_id"] for w in pops.get("/api/state").json()["worked"]} == {house["mine"]["id"], house["secret"]["id"]}
    assert [w["item_id"] for w in em.get("/api/state").json()["worked"]] == [house["mine"]["id"]]
    assert house["new"].get("/api/state").json().get("worked", []) == []


def test_assigned_sees_only_its_tasks_reminders(house):
    pops, em = house["pops"], house["em"]
    for task in (house["mine"], house["secret"], house["vet"]):
        assert pops.patch(f"/api/items/{task['id']}", json={"remind_at": "2099-01-01T09:00:00+11:00"}).status_code == 200
    engine = house["app"].state.engine
    for task in (house["mine"], house["secret"], house["vet"]):
        engine.work.log("reminded", task["id"])  # each has had its first reminder
    assert {r["item_id"] for r in pops.get("/api/state").json()["reminders"]} == {house["mine"]["id"], house["secret"]["id"], house["vet"]["id"]}
    assert [r["item_id"] for r in em.get("/api/state").json()["reminders"]] == [house["mine"]["id"]]  # not Pops's own, nor the Health one
    assert house["new"].get("/api/state").json().get("reminders", []) == []


def test_assigned_sees_old_finished_records_of_its_own_tasks_only(house):
    pops, em, engine = house["pops"], house["em"], house["app"].state.engine
    for task in (house["mine"], house["secret"]):
        engine.work.log("reminded", task["id"])
    assert pops.post(f"/api/items/{house['mine']['id']}/complete").status_code == 200
    engine.db.run("UPDATE items SET completed_at = '2020-01-01T09:00:00+11:00' WHERE id = ?", (house["mine"]["id"],))  # long done
    seen = [r["item_id"] for r in em.get("/api/state").json()["reminders"]]
    assert seen == [house["mine"]["id"]]
