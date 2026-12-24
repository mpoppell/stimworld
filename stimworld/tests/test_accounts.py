"""Home Assistant accounts and their levels: Everything, Assigned or Nothing."""

import pytest

from app.access.accounts import LEVELS, Accounts
from app.work import ValidationError


@pytest.fixture
def accounts(engine):
    return Accounts(engine.db, engine.clock)


def test_the_levels():
    assert LEVELS == ("everything", "assigned", "nothing")


def test_the_presence_persons_account_gets_everything_and_others_nothing(accounts):
    assert accounts.seen("u-em", "Em", presence_user="u-pops")["level"] == "nothing"
    assert accounts.seen("u-pops", "Pops", presence_user="u-pops")["level"] == "everything"
    assert accounts.seen("u-slippy", "Slippy", presence_user="u-pops")["level"] == "nothing"


def test_without_a_presence_person_the_first_account_gets_everything(accounts):
    assert accounts.seen("u-pops", "Pops", presence_user=None)["level"] == "everything"
    assert accounts.seen("u-em", "Em", presence_user=None)["level"] == "nothing"


def test_seeing_an_account_again_keeps_its_level_and_updates_its_name(accounts):
    accounts.seen("u-pops", "Pops", presence_user=None)
    accounts.seen("u-em", "Em", presence_user=None)
    accounts.set_level("u-em", "assigned")
    again = accounts.seen("u-em", "Emily", presence_user="u-em")
    assert again["level"] == "assigned" and again["name"] == "Emily"
    assert accounts.level("u-em") == "assigned"


def test_an_unknown_account_has_no_level(accounts):
    assert accounts.level("u-nobody") == "nothing"


def test_a_level_must_be_one_of_the_three(accounts):
    accounts.seen("u-pops", "Pops", presence_user=None)
    accounts.seen("u-em", "Em", presence_user=None)
    with pytest.raises(ValidationError):
        accounts.set_level("u-em", "admin")


def test_the_last_everything_account_cant_be_lowered(accounts):
    accounts.seen("u-pops", "Pops", presence_user=None)
    with pytest.raises(ValidationError):
        accounts.set_level("u-pops", "assigned")
    accounts.seen("u-slippy", "Slippy", presence_user=None)
    accounts.set_level("u-slippy", "everything")
    accounts.set_level("u-pops", "assigned")
    assert accounts.level("u-pops") == "assigned"


def test_all_lists_every_account_with_its_level(accounts):
    accounts.seen("u-pops", "Pops", presence_user=None)
    accounts.seen("u-em", "Em", presence_user=None)
    assert [(a["user_id"], a["name"], a["level"]) for a in accounts.all()] == [
        ("u-em", "Em", "nothing"), ("u-pops", "Pops", "everything")]


def test_assigning_a_task_or_thing_to_accounts(accounts, engine):
    accounts.seen("u-pops", "Pops", presence_user=None)
    accounts.seen("u-em", "Em", presence_user=None)
    task = engine.work.create_item({"title": "Water the plants"})
    accounts.assign("task", task["id"], ["u-em"])
    assert accounts.assigned_to("task", task["id"]) == ["u-em"]
    assert accounts.assigned_of("u-em") == {("task", task["id"])}
    accounts.assign("task", task["id"], [])
    assert accounts.assigned_to("task", task["id"]) == []
    with pytest.raises(ValidationError):
        accounts.assign("task", task["id"], ["u-stranger"])
    with pytest.raises(ValidationError):
        accounts.assign("meeting", 1, ["u-em"])


def test_a_task_and_a_thing_can_be_marked_health(engine):
    task = engine.work.create_item({"title": "Refill the script"})
    assert engine.db.one("SELECT health FROM items WHERE id = ?", (task["id"],))["health"] == 0
    thing = engine.register.create({"kind": "thing", "name": "Inhaler"})
    assert engine.db.one("SELECT health FROM things WHERE id = ?", (thing["id"],))["health"] == 0
