"""Spoken words (voice)
For: turning what someone said to Assist into a day and time ("Saturday at 10") and into tasks ("the bins").
Remember: plain functions, no database. A weekday means the next one after today; a bare hour from 1 to 7 is afternoon.
Matching tries the exact name, then every word said, then names that sound close (speech-to-text spells loosely)."""

from __future__ import annotations

import re
from calendar import monthrange
from datetime import date, timedelta
from difflib import SequenceMatcher

DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]
NUMBERS = {w: n for n, w in enumerate(["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
                                        "eleven", "twelve"])}
SKIP = {"the", "a", "an", "my", "our", "this", "on", "for", "of"}


def _month(word: str) -> int | None:
    word = word[:3]
    return next((i + 1 for i, m in enumerate(MONTHS) if m.startswith(word)), None) if len(word) == 3 else None


def _on_or_after(today: date, day: int, month: int | None = None) -> date | None:
    year, month = today.year, month or today.month
    for _ in range(13):
        if day <= monthrange(year, month)[1]:
            d = date(year, month, day)
            if d >= today:
                return d
        if month == 12:
            year, month = year + 1, 1
        else:
            month += 1
    return None


def _time(text: str) -> tuple[str, str | None] | None:
    """Split off "at 10", "at 2:30 pm" or "9 am": (what's left, "HH:MM"), or None when the time makes no sense."""
    m = re.search(r"(?:\bat\s+([a-z]+|\d{1,2})(?::(\d{2}))?|\b(\d{1,2})(?::(\d{2}))?)\s*(am|pm)?\s*$", text)
    if not m or (m.group(3) and not m.group(5)):
        return text, None
    raw = m.group(1) or m.group(3)
    hour = int(raw) if raw.isdigit() else NUMBERS.get(raw)
    minute = int(m.group(2) or m.group(4) or 0)
    if hour is None or minute > 59 or hour > 23 or (m.group(5) and not 1 <= hour <= 12):
        return None
    if m.group(5) == "pm" and hour < 12:
        hour += 12
    elif m.group(5) == "am" and hour == 12:
        hour = 0
    elif not m.group(5) and 1 <= hour <= 7:
        hour += 12
    return text[:m.start()].strip(), f"{hour:02d}:{minute:02d}"


def when_from(said: str, today: date) -> tuple[str, str | None] | None:
    """What day and time "Saturday at 10", "tomorrow", "the 4th" or "4 January" means, as (YYYY-MM-DD, HH:MM or None)."""
    text = re.sub(r"[^a-z0-9: ]", " ", said.lower().replace("a.m.", "am").replace("p.m.", "pm"))
    text = re.sub(r"(\d)\s*(am|pm)\b", r"\1 \2", " ".join(text.split()))
    if text == "tonight":
        return today.isoformat(), "19:00"
    split = _time(text)
    if split is None:
        return None
    text, at = split
    words = [w for w in text.split() if w not in SKIP]
    if words[:1] == ["next"] and len(words) > 1 and words[1] in DAYS:
        words = words[1:]
    day: date | None = None
    phrase = " ".join(words)
    if phrase in ("", "today"):
        day = today if (phrase or at) else None
    elif phrase == "tomorrow":
        day = today + timedelta(days=1)
    elif phrase == "day after tomorrow":
        day = today + timedelta(days=2)
    elif phrase == "next week":
        day = today + timedelta(days=7 - today.weekday())
    elif phrase in ("weekend", "next weekend"):
        day = today if today.weekday() >= 5 and phrase == "weekend" else today + timedelta(days=(5 - today.weekday()) % 7 or 7)
    elif phrase in DAYS:
        day = today + timedelta(days=(DAYS.index(phrase) - today.weekday()) % 7 or 7)
    else:
        nums = [int(re.sub(r"(st|nd|rd|th)$", "", w)) for w in words if re.fullmatch(r"\d{1,2}(st|nd|rd|th)?", w)]
        months = [m for m in (_month(w) for w in words) if m]
        if len(nums) == 1 and len(words) == len(nums) + len(months) and len(months) <= 1:
            day = _on_or_after(today, nums[0], months[0] if months else None)
    return (day.isoformat(), at) if day else None


def _words(text: str) -> list[str]:
    out = []
    for w in re.sub(r"[^a-z0-9 ]", " ", text.lower()).split():
        if w in SKIP:
            continue
        out.append(w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w)
    return out


def _sounds(said: list[str], title: list[str]) -> float:
    if not said or not title:
        return 0.0
    each = [max(SequenceMatcher(None, w, t).ratio() for t in title) for w in said]
    return sum(each) / len(each) if min(each) >= 0.5 else 0.0


def match_tasks(said: str, tasks: list[dict]) -> list[dict]:
    """The tasks "the bins" means: one is a match, several mean ask which, none means none."""
    want = _words(said)
    if not want:
        return []
    named = [(t, _words(t["title"])) for t in tasks]
    exact = [t for t, w in named if w == want]
    if exact:
        return exact
    within = [t for t, w in named if all(x in w for x in want)]
    if within:
        return within
    scored = sorted(((_sounds(want, w), t) for t, w in named), key=lambda p: -p[0])
    if not scored or scored[0][0] < 0.65:
        return []
    return [t for s, t in scored if s >= scored[0][0] - 0.05]
