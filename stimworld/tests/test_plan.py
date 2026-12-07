"""Planning the day: a time on the planned day, and an estimate."""

import pytest

from app.work import ValidationError


def test_a_time_and_an_estimate(engine):
    w = engine.work
    item = w.create_item({"title": "Write the brief"})
    today = w.today().isoformat()
    item = w.update_item(item["id"], {"planned_time": "9:30", "estimate": 45})
    assert (item["planned_day"], item["planned_time"], item["estimate"]) == (today, "09:30", 45)
    # another day: the time there isn't planned yet
    item = w.update_item(item["id"], {"planned_day": "2030-01-02"})
    assert item["planned_time"] is None and item["estimate"] == 45
    with pytest.raises(ValidationError):
        w.update_item(item["id"], {"planned_time": "25:00"})
    with pytest.raises(ValidationError):
        w.update_item(item["id"], {"estimate": 2})


def test_set_a_whole_plan(client, engine):
    w = engine.work
    a, b = w.create_item({"title": "A"}), w.create_item({"title": "B"})
    today = w.today().isoformat()
    r = client.post("/api/plan", json={"day": today, "slots": [{"item": a["id"], "time": "10:00"}, {"item": b["id"], "time": "11:15"}]})
    assert r.status_code == 200
    times = {i["title"]: (i["planned_day"], i["planned_time"]) for i in r.json()["items"] if i["title"] in "AB"}
    assert times == {"A": (today, "10:00"), "B": (today, "11:15")}
    # clearing keeps them on the day
    client.post("/api/plan", json={"day": today, "slots": [{"item": a["id"], "time": None}]})
    assert (w.item(a["id"])["planned_day"], w.item(a["id"])["planned_time"]) == (today, None)


def test_estimates_from_asana_fields():
    from app.asana_sync import estimate

    def task(name, kind, value):
        return {"custom_fields": [{"name": name, "resource_subtype": kind,
                                   "enum_value": {"name": value} if kind == "enum" else None,
                                   "number_value": value if kind == "number" else None}]}
    assert estimate(task("Estimated time", "number", 45)) == (45, "Estimated time")
    assert estimate(task("Estimated time", "number", 1.5)) == (90, "Estimated time")  # hours
    assert estimate(task("Effort", "enum", "(2) Low")) == (30, "Effort")
    assert estimate(task("Effort", "enum", "(5) Very High")) == (180, "Effort")
    assert estimate(task("Priority", "enum", "High")) == (None, None)
