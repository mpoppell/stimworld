"""The open task's layout: the order of its sections and when each shows. One for everyone, and each account's own on top."""
from app import task_layout

ORDER = [s for s, _ in task_layout.SECTIONS]


def test_a_layout_is_cleaned_and_keeps_every_section(client):
    got = client.put("/api/task-layout", json={"layout": [{"key": "planned", "show": "always"}, {"key": "notes", "show": "filled"},
                                                          {"key": "planned", "show": "tucked"}, {"key": "nope", "show": "always"}]}).json()
    mine = got["task_layout"]["mine"]
    assert [s["key"] for s in mine][:2] == ["planned", "notes"] and mine[1]["show"] == "filled"
    assert sorted(s["key"] for s in mine) == sorted(ORDER)  # none lost, none twice, nothing unknown
    assert client.put("/api/task-layout", json={"layout": [{"key": "notes", "show": "sometimes"}]}).status_code == 422


def test_everyone_and_mine_and_reset(client):
    shared = [{"key": "planned", "show": "always"}]
    client.put("/api/task-layout", json={"layout": shared, "everyone": True})
    state = client.get("/api/state").json()["task_layout"]
    assert state["everyone"][0]["key"] == "planned" and state["mine"] is None
    client.put("/api/task-layout", json={"layout": [{"key": "files", "show": "tucked"}]})
    assert client.get("/api/state").json()["task_layout"]["mine"][0]["key"] == "files"
    client.delete("/api/task-layout")
    assert client.get("/api/state").json()["task_layout"]["mine"] is None
