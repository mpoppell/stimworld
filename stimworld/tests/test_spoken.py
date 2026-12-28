"""Spoken words: which day and time "Saturday at 10" means, and which task "the bins" means."""
from datetime import date

from app.spoken import match_tasks, when_from

MON = date(2026, 12, 7)  # a Monday


def test_days_and_times():
    w = lambda s: when_from(s, MON)
    assert w("today") == ("2026-12-07", None)
    assert w("tomorrow") == ("2026-12-08", None)
    assert w("the day after tomorrow") == ("2026-12-09", None)
    assert w("Saturday") == ("2026-12-12", None)
    assert w("next Saturday") == ("2026-12-12", None)
    assert w("Monday") == ("2026-12-14", None)  # said on a Monday: next week's
    assert w("next week") == ("2026-12-14", None)
    assert w("the weekend") == ("2026-12-12", None)
    assert w("the 4th") == ("2027-01-04", None)  # the 4th has passed this month
    assert w("the 20th") == ("2026-12-20", None)
    assert w("4 January") == ("2027-01-04", None)
    assert w("January 4th") == ("2027-01-04", None)
    assert w("Saturday at 10") == ("2026-12-12", "10:00")
    assert w("tomorrow at 2") == ("2026-12-08", "14:00")
    assert w("tomorrow at 2:30 pm") == ("2026-12-08", "14:30")
    assert w("Tuesday at 9 am") == ("2026-12-08", "09:00")
    assert w("Tuesday at ten") == ("2026-12-08", "10:00")
    assert w("tonight") == ("2026-12-07", "19:00")
    assert w("the moon") is None
    assert w("Saturday at 25") is None


TASKS = [
    {"id": 1, "title": "Put the bins out", "today": True, "focus": False},
    {"id": 2, "title": "Clean the gutters", "today": False, "focus": False},
    {"id": 3, "title": "Clean the back gutters", "today": False, "focus": False},
    {"id": 4, "title": "Oil the hinges", "today": False, "focus": False},
]


def test_matching_task_names():
    m = lambda s: [t["id"] for t in match_tasks(s, TASKS)]
    assert m("the bins") == [1]
    assert m("bin") == [1]
    assert m("put the bins out") == [1]
    assert m("Oil the hinge") == [4]
    assert m("clean the gutters") == [2]  # an exact name wins over a longer one
    assert m("gutters") == [2, 3]  # two: ask which
    assert m("back gutters") == [3]
    assert m("oyl the hinjes") == [4]  # close enough, as speech-to-text spells it
    assert m("walk the dog") == []
