"""What each account sees in the state: everything, what's assigned, or nothing, and Home Assistant's shared view."""

import pytest

from app.access.accounts import Accounts
from app.access.viewer import Viewer


@pytest.fixture
def home(engine):
    """Pops (everything), Em (assigned), a stranger (nothing); Em is given one task."""
    acc = Accounts(engine.db, engine.clock)
    acc.seen("u-pops", "Pops", presence_user=None)
    acc.seen("u-em", "Em", presence_user=None)
    acc.seen("u-new", "New", presence_user=None)
    acc.set_level("u-em", "assigned")
    w, reg, con = engine.work, engine.register, engine.work.connections
    t = {name: w.create_item({"title": name, "description": f"notes for {name}"})
         for name in ("Feed the cat", "Buy cat food", "Pops's secret", "Book the vet")}
    things = {name: reg.create({"kind": "thing", "name": name}) for name in ("Cat bowl", "Cat medicine", "Pops's diary")}
    engine.db.run("UPDATE things SET health = 1 WHERE id = ?", (things["Cat medicine"]["id"],))
    engine.db.run("UPDATE items SET health = 1 WHERE id = ?", (t["Book the vet"]["id"],))
    con.add("connected", ("task", t["Feed the cat"]["id"]), ("thing", things["Cat bowl"]["id"]))
    con.add("connected", ("task", t["Feed the cat"]["id"]), ("thing", things["Cat medicine"]["id"]))
    con.add("connected", ("task", t["Feed the cat"]["id"]), ("task", t["Buy cat food"]["id"]))
    con.add("connected", ("task", t["Feed the cat"]["id"]), ("task", t["Book the vet"]["id"]))
    con.add("connected", ("task", t["Pops's secret"]["id"]), ("thing", things["Pops's diary"]["id"]))
    acc.assign("task", t["Feed the cat"]["id"], ["u-em"])
    return {"acc": acc, "tasks": t, "things": things}


def titles(state):
    return sorted(i["title"] for i in state["items"])


def names(state):
    return sorted(t["name"] for t in state["register"]["things"])


def test_everything_sees_everything_with_who_its_assigned_to(engine, home):
    s = Viewer("everything", "u-pops", "Pops").filter_state(engine, engine.state())
    assert titles(s) == ["Book the vet", "Buy cat food", "Feed the cat", "Pops's secret"]
    assert names(s) == ["Cat bowl", "Cat medicine", "Pops's diary"]
    feed = next(i for i in s["items"] if i["title"] == "Feed the cat")
    assert feed["assigned"] == ["u-em"] and feed["health"] is False
    assert s["viewer"] == {"level": "everything", "user_id": "u-pops", "name": "Pops"}
    assert [a["user_id"] for a in s["accounts"]] == ["u-em", "u-new", "u-pops"]


def test_assigned_sees_its_task_and_what_it_touches_but_no_health_through_a_connection(engine, home):
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, engine.state())
    assert titles(s) == ["Feed the cat"]  # its lists hold only its own tasks
    assert names(s) == ["Cat bowl"]  # not the Health thing, not the diary
    feed = next(i for i in s["items"] if i["title"] == "Feed the cat")
    assert {c["other"] for c in feed["connections"]} == {home["tasks"]["Buy cat food"]["id"]}
    tasks, things, near = Viewer("assigned", "u-em", "Em").visible(engine)
    assert home["tasks"]["Buy cat food"]["id"] in tasks and near == {home["tasks"]["Buy cat food"]["id"]}
    assert home["tasks"]["Book the vet"]["id"] not in tasks


def test_a_task_one_connection_away_stays_out_of_its_lists(engine, home):
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, engine.state())
    assert "Buy cat food" not in titles(s)


def test_a_health_item_shows_when_its_assigned(engine, home):
    home["acc"].assign("thing", home["things"]["Cat medicine"]["id"], ["u-em"])
    home["acc"].assign("task", home["tasks"]["Book the vet"]["id"], ["u-em"])
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, engine.state())
    assert "Cat medicine" in names(s) and "Book the vet" in titles(s)


def test_assigned_gets_no_settings_calendar_rules_or_other_peoples_accounts(engine, home):
    engine.work.update_settings({"notify_targets": ["notify.mobile_app_pops"]})
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, engine.state())
    assert s["settings"]["notify_targets"] == [] and s["settings"]["calendars"] == {}
    assert s["agenda"]["events"] == [] and s["rules"] == [] and s["accounts"] == []
    assert s["viewer"]["level"] == "assigned"


def test_the_timer_doesnt_say_what_someone_else_is_timing(engine, home):
    engine.timer.start("pomodoro", home["tasks"]["Pops's secret"]["id"], intent="the secret plan")
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, engine.state())
    assert s["timer"]["item_id"] is None and s["timer"]["intent"] is None


def test_the_timer_doesnt_say_which_meeting_paused_it(engine, home):
    engine.timer.start("pomodoro", None)
    engine.timer.pause_for_meeting({"id": "calendar.wrk:1", "title": "Pay review"})
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, engine.state())
    assert "Pay review" not in str(s["timer"]) and s["timer"]["meeting"]["status"] == "on"


def test_nothing_sees_nothing(engine, home):
    s = Viewer("nothing", "u-new", "New").filter_state(engine, engine.state())
    assert s["items"] == [] and s["register"]["things"] == [] and s["viewer"]["level"] == "nothing"


def test_home_assistants_shared_view_leaves_out_health(engine, home):
    s = Viewer.shared().filter_state(engine, engine.state())
    assert titles(s) == ["Buy cat food", "Feed the cat", "Pops's secret"]
    assert names(s) == ["Cat bowl", "Pops's diary"]
    feed = next(i for i in s["items"] if i["title"] == "Feed the cat")
    assert home["tasks"]["Book the vet"]["id"] not in {c.get("other") for c in feed["connections"]}


def test_files_show_only_with_what_they_belong_to(engine, home):
    state = engine.state()
    bowl, diary = home["things"]["Cat bowl"]["id"], home["things"]["Pops's diary"]["id"]
    state["register"]["files"] = [{"id": 1, "owner": f"thing:{bowl}"}, {"id": 2, "owner": f"thing:{diary}"},
                                  {"id": 3, "owner": f"task:{home['tasks']['Pops\'s secret']['id']}"}]
    s = Viewer("assigned", "u-em", "Em").filter_state(engine, state)
    assert [f["id"] for f in s["register"]["files"]] == [1]
