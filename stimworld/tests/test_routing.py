"""Where notifications go: every browser that has joined, and the phone where it's switched on."""
from .conftest import run


def test_browsers_come_from_the_html5_entities(engine):
    engine.ha.add_browser("work_laptop")
    engine.ha.registry += [{"entity_id": "notify.mobile_app_s26u", "platform": "mobile_app", "device_id": "phone"},
                           {"entity_id": "light.desk", "platform": "hue", "device_id": "dev-work_laptop"}]
    assert run(engine.browsers()) == [{"entity_id": "notify.work_laptop", "name": "Work Laptop", "event": "event.work_laptop"}]


def test_browsers_are_kept_then_asked_again(engine):
    engine.ha.add_browser("work_laptop")
    run(engine.browsers())
    run(engine.browsers())
    assert engine.ha.ws_calls == 1
    engine.ha.add_browser("home_pc")
    assert len(run(engine.browsers(fresh=True))) == 2 and engine.ha.ws_calls == 2


def test_phone_for_is_cleaned(engine, client):
    r = client.patch("/api/settings", json={"phone_for": {"home": True, "work": False, "streams": [999999], "stray": 1},
                                          "notify_browsers_off": ["notify.work_laptop", 5]})
    assert r.status_code == 200
    s = engine.work.settings()
    assert s["phone_for"] == {"home": True, "work": False, "streams": []}
    assert s["notify_browsers_off"] == ["notify.work_laptop"]


def test_ha_options_list_browsers(engine, client):
    engine.ha.add_browser("work_laptop")
    assert client.get("/api/ha/options").json()["browsers"] == [{"entity_id": "notify.work_laptop", "name": "Work Laptop"}]


PHONE = "notify.mobile_app_s26u"


def with_phone(engine, **phone_for):
    engine.work.update_settings({"notify_targets": [PHONE], **({"phone_for": phone_for} if phone_for else {})})


def sent(engine):
    """Who got what: browsers by html5.send_message, phones by notify.<service>."""
    out = []
    for domain, service, data in engine.ha.calls:
        if domain == "html5" and service == "send_message":
            out.append((data["entity_id"], data.get("title"), data.get("message")))
        elif domain == "notify" and data.get("message") != "clear_notification":
            out.append((f"notify.{service}", data.get("title"), data.get("message")))
    return out


def ping(engine, item_id=None, title="Write the spec starts now", kind="reminders"):
    engine.ha.calls.clear()
    run(engine.notify(title, "Start it, or skip it.", [{"action": "STIMWORLD_SKIP", "title": "Skip"}], "stimworld_block", kind, item_id))
    return {who for who, _t, _m in sent(engine)}


def task(engine, title="Write the spec", stream="projects", **more):
    return engine.work.create_item({"title": title, "streams": [stream], **more})["id"]


def test_browsers_always_get_it(engine):
    with_phone(engine)
    engine.ha.add_browser("work_laptop")
    assert ping(engine, task(engine)) == {"notify.work_laptop"}


def test_until_a_browser_joins_the_phone_gets_everything(engine):
    with_phone(engine)
    assert ping(engine, task(engine)) == {PHONE}


def test_the_phone_by_task_stream_side_or_mode(engine, client):
    engine.ha.add_browser("work_laptop")
    with_phone(engine)
    plain = task(engine, "Plain")
    assert ping(engine, plain) == {"notify.work_laptop"}
    on = task(engine, "Mine on the phone")
    assert client.patch(f"/api/items/{on}", json={"phone": True}).status_code == 200
    assert ping(engine, on) == {"notify.work_laptop", PHONE}  # the task
    stream = engine.work.item(plain)["primary_stream_id"]
    with_phone(engine, home=False, work=False, streams=[stream])
    assert ping(engine, plain) == {"notify.work_laptop", PHONE}  # its stream
    with_phone(engine, home=False, work=True, streams=[])
    assert ping(engine, plain) == {"notify.work_laptop", PHONE}  # its side: projects is Work
    assert ping(engine, task(engine, "Chore", "chores")) == {"notify.work_laptop"}
    run(engine.set_context("work"))
    assert ping(engine, None) == {"notify.work_laptop", PHONE}  # no task: the mode
    run(engine.set_context("home"))
    assert ping(engine, None) == {"notify.work_laptop"}


def test_both_contexts_follow_the_mode(engine):
    engine.ha.add_browser("work_laptop")
    with_phone(engine, home=False, work=True, streams=[])
    both = engine.work.create_item({"title": "Either", "streams": ["projects", "chores"]})["id"]
    run(engine.set_context("home"))
    assert ping(engine, both) == {"notify.work_laptop"}
    run(engine.set_context("work"))
    assert ping(engine, both) == {"notify.work_laptop", PHONE}


def test_a_browser_switched_off_gets_nothing(engine):
    engine.ha.add_browser("work_laptop")
    engine.ha.add_browser("home_pc")
    engine.work.update_settings({"notify_browsers_off": ["notify.home_pc"]})
    assert ping(engine) == {"notify.work_laptop"}


def test_health_tasks_are_a_task_everywhere(engine):
    with_phone(engine)
    engine.ha.add_browser("work_laptop")
    t = task(engine, "See the specialist", "chores")
    engine.db.run("UPDATE items SET health = 1 WHERE id = ?", (t,))
    engine.ha.calls.clear()
    run(engine.notify("Reminder", "See the specialist", [], f"stimworld_item_{t}", "reminders", t))
    assert all("specialist" not in (title or "") + (message or "") for _w, title, message in sent(engine))
    assert any("A task" in (message or "") for _w, _t, message in sent(engine))


def test_clearing_takes_it_back_everywhere(engine):
    with_phone(engine)
    engine.ha.add_browser("work_laptop")
    engine.ha.calls.clear()
    run(engine.clear_notification("stimworld_block"))
    assert ("html5", "dismiss_message", {"entity_id": "notify.work_laptop", "tag": "stimworld_block"}) in engine.ha.calls
    assert any(d == "notify" and s == "mobile_app_s26u" and data.get("message") == "clear_notification" for d, s, data in engine.ha.calls)


def test_a_kind_switched_off_goes_nowhere(engine):
    with_phone(engine)
    engine.ha.add_browser("work_laptop")
    engine.work.update_settings({"notify_pomodoro": False})
    assert ping(engine, kind="pomodoro") == set()


def test_a_gone_browser_or_refused_send_doesnt_stop_the_rest(engine):
    engine.ha.add_browser("work_laptop")
    engine.ha.add_browser("old_tablet")
    with_phone(engine, home=False, work=True, streams=[])
    engine.ha.fail_services.add("html5.send_message")
    run(engine.set_context("work"))
    assert PHONE in ping(engine)  # the browsers refused; the phone still gets it, and nothing raised


def test_browsers_get_stimworld_s_icon(engine):
    engine.ha.add_browser("work_laptop")
    ping(engine)
    (data,) = [d for dom, s, d in engine.ha.calls if dom == "html5"]
    assert data["icon"].endswith("/local/stimworld/icon.png") and data["badge"].endswith("/local/stimworld/badge.png")
    assert data["title"].startswith("Stimworld · ") and data["actions"] == [{"action": "STIMWORLD_SKIP", "title": "Skip"}]
    assert data["tag"] == "stimworld_block"


def test_phones_get_stimworld_s_icon_and_colour(engine):
    with_phone(engine)
    ping(engine)
    (data,) = [d for dom, s, d in engine.ha.calls if dom == "notify"]
    assert data["title"].startswith("Stimworld · ")
    assert data["data"]["notification_icon"].startswith("mdi:") and data["data"]["color"].startswith("#")
    assert data["data"]["channel"] == "Stimworld" and data["data"]["group"] == "stimworld"


def test_the_icon_is_put_where_home_assistant_serves_it(engine, tmp_path):
    run(engine.put_icons(tmp_path))
    assert (tmp_path / "www" / "stimworld" / "icon.png").stat().st_size > 0
    assert (tmp_path / "www" / "stimworld" / "badge.png").stat().st_size > 0


# Task 3: answers from a browser

def click(engine, action=None, kind="clicked", tag="stimworld_block", entity="event.work_laptop", old="2026-12-07T09:00:00+11:00",
          at="2026-12-07T10:00:00+11:00"):
    """A browser's event entity firing: its state is the time it fired, and the old state the time before."""
    attrs = {"event_type": kind, "tag": tag, **({"action": action} if action else {})}
    run(engine.handle_event("state_changed", {"entity_id": entity, "new_state": {"state": at, "attributes": attrs},
                                              "old_state": None if old is None else {"state": old, "attributes": {}}}))


def a_block_asks(engine, clock):
    from .test_blocks import at, block
    engine.agenda.events = []
    item_id = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:00")
    return item_id


def test_a_browser_button_answers_like_the_phone(engine, clock):
    engine.ha.add_browser("work_laptop")
    item_id = a_block_asks(engine, clock)
    click(engine, f"STIMWORLD_BLOCK_START_{item_id}")
    assert engine.timer.state and engine.timer.state.get("item_id") == item_id


def test_the_first_answer_clears_it_everywhere(engine, clock):
    engine.ha.add_browser("work_laptop")
    with_phone(engine)
    engine.work.update_settings({"phone_for": {"home": True, "work": True, "streams": []}})
    item_id = a_block_asks(engine, clock)
    engine.ha.calls.clear()
    click(engine, f"STIMWORLD_BLOCK_SKIP_{item_id}")
    calls = engine.ha.calls
    assert ("html5", "dismiss_message", {"entity_id": "notify.work_laptop", "tag": "stimworld_block"}) in calls
    assert any(d == "notify" and c.get("message") == "clear_notification" and c["data"]["tag"] == "stimworld_block"
               for d, _s, c in calls)


def test_a_phone_answer_clears_the_browsers_too(engine, clock):
    engine.ha.add_browser("work_laptop")
    item_id = a_block_asks(engine, clock)
    engine.ha.calls.clear()
    run(engine.handle_event("mobile_app_notification_action", {"action": f"STIMWORLD_BLOCK_SKIP_{item_id}"}))
    assert ("html5", "dismiss_message", {"entity_id": "notify.work_laptop", "tag": "stimworld_block"}) in engine.ha.calls


def test_a_click_without_a_button_does_nothing(engine, clock):
    engine.ha.add_browser("work_laptop")
    a_block_asks(engine, clock)
    engine.ha.calls.clear()
    click(engine)
    assert not engine.timer.state or engine.timer.state.get("status") in (None, "idle")
    assert engine.ha.calls == []


def test_received_and_closed_are_ignored(engine, clock):
    engine.ha.add_browser("work_laptop")
    item_id = a_block_asks(engine, clock)
    engine.ha.calls.clear()
    for kind in ("received", "closed"):
        click(engine, f"STIMWORLD_BLOCK_START_{item_id}", kind=kind)
    assert not engine.timer.state or engine.timer.state.get("item_id") != item_id
    assert engine.ha.calls == []


def test_an_unknown_event_entity_is_not_an_answer(engine, clock):
    engine.ha.add_browser("work_laptop")
    item_id = a_block_asks(engine, clock)
    click(engine, f"STIMWORLD_BLOCK_START_{item_id}", entity="event.doorbell")
    assert not engine.timer.state or engine.timer.state.get("item_id") != item_id


def test_a_browser_answer_reaches_health(tmp_path, engine, clock):
    from .test_health_runner import EVENING, own
    own(tmp_path, engine)
    engine.ha.add_browser("work_laptop")
    clock.now = EVENING
    run(engine.health_tick())
    seen = []

    async def heard(event_type, data):
        if event_type == "mobile_app_notification_action":
            seen.append(data["action"])
    engine.health_runner.handle_event = heard
    click(engine, "WBT_TAKEN_1", tag="wbt_dose_1")
    assert seen == ["WBT_TAKEN_1"]


# Task 5: the task's own switch

def test_a_tasks_phone_switch_is_kept(client, engine):
    item = task(engine)
    client.patch(f"/api/items/{item}", json={"phone": True})
    assert next(i for i in client.get("/api/state").json()["items"] if i["id"] == item)["phone"] is True
    client.patch(f"/api/items/{item}", json={"title": "Renamed"})  # other changes keep it
    assert engine.work.item(item)["phone"] is True
    client.patch(f"/api/items/{item}", json={"phone": False})
    assert engine.work.item(item)["phone"] is False


def test_the_test_goes_everywhere(client, engine):
    engine.ha.add_browser("work_laptop")
    with_phone(engine)  # with the phone switched on for nothing
    client.post("/api/notify-test")
    assert any(d == "html5" and c["entity_id"] == "notify.work_laptop" for d, _s, c in engine.ha.calls)
    assert engine.ha.notifications()


def test_with_only_a_browser_the_test_still_goes(client, engine):
    engine.ha.add_browser("work_laptop")
    assert client.post("/api/notify-test").status_code == 200
    assert any(d == "html5" for d, _s, _c in engine.ha.calls)


# From the whole-branch review

def test_a_click_coming_back_after_a_restart_is_not_an_answer(engine, clock):
    engine.ha.add_browser("work_laptop")
    item_id = a_block_asks(engine, clock)
    for old in (None, "unavailable", "unknown", "2026-12-07T10:00:00+11:00"):  # restored, back from unavailable, or not new
        click(engine, f"STIMWORLD_BLOCK_START_{item_id}", old=old)
    assert not engine.timer.state or engine.timer.state.get("item_id") != item_id


def test_if_no_browser_takes_it_the_phone_does(engine):
    engine.ha.add_browser("work_laptop")
    with_phone(engine)  # the phone switched on for nothing
    engine.ha.fail_services.add("html5.send_message")
    assert PHONE in ping(engine)


def test_both_mode_sends_to_the_phone_if_home_or_work_is_on(engine):
    engine.ha.add_browser("work_laptop")
    with_phone(engine, home=False, work=True, streams=[])
    run(engine.set_context("both"))
    assert PHONE in ping(engine, None)
    with_phone(engine, home=False, work=False, streams=[])
    assert PHONE not in ping(engine, None)


def test_a_newer_question_the_phone_doesnt_get_takes_the_old_one_off_it(engine):
    engine.ha.add_browser("work_laptop")
    with_phone(engine, home=True, work=False, streams=[])
    run(engine.set_context("home"))
    assert PHONE in ping(engine, None)  # the first question reaches the phone
    run(engine.set_context("work"))
    ping(engine, None)  # the next one, same tag, doesn't
    assert any(d == "notify" and c.get("message") == "clear_notification" and c["data"]["tag"] == "stimworld_block"
               for d, _s, c in engine.ha.calls)
