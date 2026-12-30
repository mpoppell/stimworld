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
