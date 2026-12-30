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
