from .conftest import run

SHOP = "todo.shopping_list"


def items_in(engine, key):
    stream = engine.work.find_stream(key)["id"]
    return [i for i in engine.work.items_for_state({}, {}) if stream in i["streams"]]


def test_first_read_is_a_baseline_then_changes_are_logged(engine, ha):
    ha.add_todo(SHOP, "Milk")
    ha.add_todo(SHOP, "Eggs", status="completed")
    run(engine.todo.sync_all())
    shop = items_in(engine, "shopping")
    assert {(i["title"], i["status"]) for i in shop} == {("Milk", "open"), ("Eggs", "done")}
    kinds = [a["kind"] for a in engine.work.activity()]
    assert kinds.count("baseline") == 2 and "appeared" not in kinds
    ha.add_todo(SHOP, "Bread")
    run(engine.todo.sync_all())
    assert "appeared" in [a["kind"] for a in engine.work.activity()]
    assert engine.todo.status()[SHOP]["ok"]


def test_changes_in_home_assistant_come_in(engine, ha):
    uid = ha.add_todo(SHOP, "Milk")
    run(engine.todo.sync_all())
    ha.todo(SHOP, uid).update(summary="Oat milk", status="completed")
    run(engine.todo.sync_all())
    item = items_in(engine, "shopping")[0]
    assert (item["title"], item["status"], item["key"]) == ("Oat milk", "done", f"ha_todo:{SHOP}:{uid}")
    ha.todo(SHOP, uid)["status"] = "needs_action"
    run(engine.todo.sync_all())
    assert items_in(engine, "shopping")[0]["status"] == "open"


def test_changes_here_go_to_home_assistant(engine, ha):
    uid = ha.add_todo(SHOP, "Milk")
    run(engine.todo.sync_all())
    item = items_in(engine, "shopping")[0]
    engine.work.update_item(item["id"], {"title": "Milk 2L", "description": "full cream"})
    engine.work.complete(item["id"])
    run(engine.todo.sync_all())
    t = ha.todo(SHOP, uid)
    assert t["summary"] == "Milk 2L" and t["status"] == "completed"
    assert "description" not in t  # the shopping list can't hold descriptions; not sent
    # and our change doesn't bounce back as Home Assistant's
    run(engine.todo.sync_all())
    item = engine.work.item(item["id"])
    assert item["title"] == "Milk 2L" and item["status"] == "done" and not item["syncing"]


def test_new_task_in_linked_stream_is_added_and_linked(engine, ha):
    item = run(engine.quick_add("Dishwasher tablets #shopping", "home"))
    assert item["source"] == "ha_todo" and item["syncing"]
    engine.work.complete(item["id"])  # ticked off before it even reached the list
    run(engine.todo.sync_all())
    run(engine.todo.sync_all())
    [t] = ha.todos[SHOP]
    assert t["summary"] == "Dishwasher tablets" and t["status"] == "completed"
    item = engine.work.item(item["id"])
    assert item["key"] == f"ha_todo:{SHOP}:{t['uid']}" and not item["syncing"]
    assert len(items_in(engine, "shopping")) == 1  # linked, not duplicated


def test_delete_removes_from_list_and_undo_puts_it_back(engine, ha):
    ha.add_todo(SHOP, "Coffee")
    run(engine.todo.sync_all())
    item = items_in(engine, "shopping")[0]
    engine.work.delete(item["id"])
    run(engine.todo.sync_all())
    assert ha.todos[SHOP] == []
    assert items_in(engine, "shopping") == []
    engine.work.undo()
    run(engine.todo.sync_all())
    run(engine.todo.sync_all())
    assert [t["summary"] for t in ha.todos[SHOP]] == ["Coffee"]
    assert [i["title"] for i in items_in(engine, "shopping")] == ["Coffee"]


def test_item_removed_in_home_assistant_leaves_then_returns(engine, ha):
    uid = ha.add_todo(SHOP, "Batteries")
    run(engine.todo.sync_all())
    saved = ha.todos[SHOP][:]
    ha.todos[SHOP] = []
    run(engine.todo.sync_all())
    assert items_in(engine, "shopping") == []
    ha.todos[SHOP] = saved
    run(engine.todo.sync_all())
    assert [i["title"] for i in items_in(engine, "shopping")] == ["Batteries"]
    assert engine.work.item_by_key(f"ha_todo:{SHOP}:{uid}")


def test_descriptions_go_to_lists_that_hold_them(engine, ha):
    uid = ha.add_todo("todo.haos_list", "Back up Proxmox")
    run(engine.todo.sync_all())
    item = items_in(engine, "homelab")[0]
    engine.work.update_item(item["id"], {"description": "PBS to the NAS"})
    run(engine.todo.sync_all())
    assert ha.todo("todo.haos_list", uid)["description"] == "PBS to the NAS"


def test_failed_push_is_retried(engine, ha):
    uid = ha.add_todo(SHOP, "Tea")
    run(engine.todo.sync_all())
    item = items_in(engine, "shopping")[0]
    ha.fail_services.add("todo.update_item")
    engine.work.complete(item["id"])
    run(engine.todo.sync_all())
    assert ha.todo(SHOP, uid)["status"] == "needs_action"
    assert engine.work.item(item["id"])["status"] == "done"  # Home Assistant's old value doesn't win
    ha.fail_services.clear()
    run(engine.todo.sync_all())
    assert ha.todo(SHOP, uid)["status"] == "completed"


def test_missing_list_reports_an_error(engine, ha):
    del ha.todos["todo.haos_list"]
    run(engine.todo.sync_all())
    assert not engine.todo.status()["todo.haos_list"]["ok"]


def test_a_task_says_what_it_syncs_with(engine, ha):
    """Syncs: under the title. A to-do list item syncs with Home Assistant as you edit (title and
    notes marked); one an app put there (Wellbeing) names that app too; a task of your own doesn't."""
    ha.add_todo(SHOP, "Milk")
    ha.add_todo(SHOP, "Take Calmroot (6am)", description="3 drops. From Wellbeing. Tick it off to log it as taken.")
    ha.add_todo(SHOP, "New script", description="From Wellbeing.\n\nOpen in Wellbeing: /hassio/ingress/882b0587_wellbeing_tracker")
    run(engine.todo.sync_all())
    by = {i["title"]: i for i in items_in(engine, "shopping")}
    milk = by["Milk"]["syncs"]
    assert [(x["app"], x["how"]) for x in milk] == [("Home Assistant", "auto")]
    assert milk[0]["fields"] == ["title", "description"] and "Shopping list" in milk[0]["what"]
    for title in ("Take Calmroot (6am)", "New script"):
        assert [x["app"] for x in by[title]["syncs"]] == ["Home Assistant", "Wellbeing"]
    mine = engine.work.create_item({"title": "Sort the shed"})
    assert engine.work.item(mine["id"])["syncs"] == []
