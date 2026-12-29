"""Appearance: each Home Assistant account's text size, spacing and colours, kept with the account so they follow it across devices."""
from .test_access_levels import house  # noqa: F401  (the accounts fixture)

DEFAULT = {"text": 1, "space": 1, "colours": {"home": None, "work": None, "both": None}, "same": False}


def test_everyone_starts_with_the_defaults(house):
    for who in ("pops", "em", "new"):
        assert house[who].get("/api/state").json()["appearance"] == DEFAULT


def test_an_account_saves_its_own_and_only_sees_its_own(house):
    r = house["pops"].put("/api/appearance", json={"text": 1.1, "space": 0.75, "colours": {"home": "#A8612A"}})
    assert r.status_code == 200
    mine = {"text": 1.1, "space": 0.75, "colours": {"home": "#a8612a", "work": None, "both": None}, "same": False}
    assert r.json()["appearance"] == mine
    assert house["pops"].get("/api/state").json()["appearance"] == mine
    assert house["em"].get("/api/state").json()["appearance"] == DEFAULT
    assert house["em"].put("/api/appearance", json={"text": 1.25, "same": True}).status_code == 200  # Assigned: their own
    assert house["pops"].get("/api/state").json()["appearance"] == mine
    assert house["em"].get("/api/state").json()["appearance"]["text"] == 1.25


def test_a_partial_change_keeps_the_rest_and_null_clears_a_colour(house):
    house["pops"].put("/api/appearance", json={"colours": {"home": "#a8612a", "work": "#1d5b6e"}})
    r = house["pops"].put("/api/appearance", json={"colours": {"home": None}, "same": True})
    a = r.json()["appearance"]
    assert a["colours"] == {"home": None, "work": "#1d5b6e", "both": None} and a["same"] is True


def test_bad_values_are_refused_and_nothing_is_saved(house):
    for bad in ({"text": 3}, {"text": "big"}, {"space": "x"}, {"space": 0.5}, {"colours": {"home": "red"}},
                {"colours": {"home": "#fff"}}, {"colours": {"garden": "#a8612a"}}, {"colours": "#a8612a"}, {"same": "yes"},
                {"font": "Comic Sans"}, ["text"]):
        r = house["pops"].put("/api/appearance", json=bad)
        assert r.status_code == 422, bad  # the app's answer to a refused change
    assert house["pops"].get("/api/state").json()["appearance"] == DEFAULT


def test_a_nothing_account_cant_save(house):
    assert house["new"].put("/api/appearance", json={"text": 1.1}).status_code == 403
