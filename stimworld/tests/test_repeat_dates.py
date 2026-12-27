"""When a repeating task comes round next."""
from datetime import date

import pytest

from app.repeat_dates import next_date

D = date.fromisoformat


@pytest.mark.parametrize("rule, base, today, want", [
    ({"every": 1, "unit": "day"}, "2026-12-28", "2026-12-28", "2026-12-29"),
    ({"every": 3, "unit": "day"}, "2026-12-28", "2026-12-28", "2026-12-31"),
    ({"every": 1, "unit": "week"}, "2026-12-28", "2026-12-28", "2027-01-04"),
    ({"every": 1, "unit": "week", "on": [0, 1, 2, 3, 4]}, "2027-01-01", "2027-01-01", "2027-01-04"),  # weekdays: Friday → Monday
    ({"every": 1, "unit": "week", "on": [1, 3]}, "2026-12-29", "2026-12-29", "2026-12-31"),  # Tue → Thu
    ({"every": 2, "unit": "week", "on": [0]}, "2026-12-28", "2026-12-28", "2027-01-11"),
    ({"every": 1, "unit": "month"}, "2027-01-31", "2027-01-31", "2027-02-28"),
    ({"every": 1, "unit": "month", "day": 31}, "2027-02-28", "2027-02-28", "2027-03-31"),  # keeps the 31st
    ({"every": 1, "unit": "month", "by": "weekday"}, "2027-01-12", "2027-01-12", "2027-02-09"),  # 2nd Tuesday
    ({"every": 1, "unit": "month", "by": "weekday"}, "2027-01-26", "2027-01-26", "2027-02-23"),  # last Tuesday
    ({"every": 1, "unit": "year"}, "2028-02-29", "2028-02-29", "2029-02-28"),
    ({"every": 1, "unit": "week"}, "2026-12-01", "2026-12-28", "2026-12-29"),  # late: the next Tuesday ahead, not a pile
])
def test_on_a_schedule(rule, base, today, want):
    assert next_date(rule, D(base), D(today)) == D(want)


def test_after_its_done_counts_from_the_day_its_done():
    assert next_date({"every": 3, "unit": "day", "after_done": True}, D("2026-12-01"), D("2026-12-28")) == D("2026-12-31")
