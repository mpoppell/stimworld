"""Task layout
For: the open task's sections in order, and when each shows (always, when filled, or tucked under More sections).
One layout for everyone, set by Everything accounts, and each account's own on top of it.
Remember: a layout always holds every section once, so a section added later still shows; unknown ones are dropped."""

from __future__ import annotations

from typing import Any

from .work import ValidationError

# key, then how it shows at first
SECTIONS = [("notes", "always"), ("checklist", "always"), ("fields", "always"), ("streams", "always"), ("importance", "always"),
            ("planned", "always"), ("repeat", "always"), ("connections", "always"), ("files", "always"), ("access", "always"), ("more", "always")]
SHOWS = ("always", "filled", "tucked")
EVERYONE = "task_layout"


def clean(raw: Any) -> list[dict]:
    if not isinstance(raw, list):
        raise ValidationError("A layout is a list of sections")
    known, out, seen = dict(SECTIONS), [], set()
    for s in raw:
        if not isinstance(s, dict) or s.get("key") not in known or s["key"] in seen:
            continue
        show = s.get("show", known[s["key"]])
        if show not in SHOWS:
            raise ValidationError("A section shows always, when filled, or tucked away")
        out.append({"key": s["key"], "show": show})
        seen.add(s["key"])
    return out + [{"key": k, "show": show} for k, show in SECTIONS if k not in seen]


def _mine_key(user_id: str | None) -> str:
    return f"task_layout:{user_id or 'local'}"


def layouts(db, user_id: str | None) -> dict:
    return {"everyone": db.kv_get(EVERYONE), "mine": db.kv_get(_mine_key(user_id))}


def save(db, user_id: str | None, raw: Any, everyone: bool) -> None:
    db.kv_set(EVERYONE if everyone else _mine_key(user_id), clean(raw))


def reset_mine(db, user_id: str | None) -> None:
    db.kv_set(_mine_key(user_id), None)
