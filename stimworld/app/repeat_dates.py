"""Repeat dates
For: when a repeating task comes round next: every N days, weeks (on ticked days), months (the same date, or the same weekday such as the 2nd or last Tuesday) or years.
Remember: on a schedule the next date is the first one after today, so missed ones don't pile up; after it's done, it counts from the day it was done."""

from __future__ import annotations

import calendar
from datetime import date, timedelta


def _month_plus(d: date, months: int, day: int) -> date:
    n = d.year * 12 + d.month - 1 + months
    y, m = divmod(n, 12)
    return date(y, m + 1, min(day, calendar.monthrange(y, m + 1)[1]))


def _nth_weekday(y: int, m: int, weekday: int, nth: int) -> date:
    """The nth (1-4) of a weekday in a month, or the last when nth is 5."""
    days = [date(y, m, d) for d in range(1, calendar.monthrange(y, m)[1] + 1) if date(y, m, d).weekday() == weekday]
    return days[-1] if nth == 5 else days[nth - 1]


def _step(rule: dict, d: date, first: date) -> date:
    every, unit = max(1, int(rule.get("every") or 1)), rule.get("unit", "day")
    if unit == "day":
        return d + timedelta(days=every)
    if unit == "week":
        on = sorted({int(x) % 7 for x in rule.get("on") or []})
        if not on:
            return d + timedelta(weeks=every)
        later = [x for x in on if x > d.weekday()]
        if later:  # another ticked day this week
            return d + timedelta(days=later[0] - d.weekday())
        monday = d - timedelta(days=d.weekday()) + timedelta(weeks=every)
        return monday + timedelta(days=on[0])
    if unit == "month":
        if rule.get("by") == "weekday":
            last = (first + timedelta(days=7)).month != first.month
            nxt = _month_plus(d, every, 1)
            return _nth_weekday(nxt.year, nxt.month, first.weekday(), 5 if last else (first.day - 1) // 7 + 1)
        return _month_plus(d, every, int(rule.get("day") or first.day))
    if unit == "year":
        return _month_plus(d, 12 * every, int(rule.get("day") or first.day))
    raise ValueError(f"Unknown repeat unit {unit}")


def next_date(rule: dict, base: date, today: date) -> date:
    """The next date after `base` (the date the done one was for), or after `today` when it counts from being done."""
    if rule.get("after_done"):
        return _step(rule, today, today)
    d = _step(rule, base, base)
    while d <= today:  # finished late: jump to the next one still ahead
        d = _step(rule, d, base)
    return d
