"""Appearance
For: each Home Assistant account's text size, spacing and colours (Settings → Appearance), kept with the account so they
follow it across devices. Light or dark stays with each browser.
Remember: only the listed values are kept; a change is checked whole before anything is saved."""

from __future__ import annotations

import re
from typing import Any

from .work import ValidationError

TEXT = (0.9, 1, 1.1, 1.25)
SPACE = (0.75, 1, 1.25)
CONTEXTS = ("home", "work", "both")
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


def default() -> dict:
    return {"text": 1, "space": 1, "colours": {c: None for c in CONTEXTS}, "same": False}


def _key(user_id: str | None) -> str:
    return f"appearance:{user_id or 'local'}"


def appearance_of(db, user_id: str | None) -> dict:
    saved = db.kv_get(_key(user_id)) or {}
    out = default()
    out.update({k: v for k, v in saved.items() if k in out and k != "colours"})
    out["colours"].update({k: v for k, v in (saved.get("colours") or {}).items() if k in CONTEXTS})
    return out


def _number(value: Any, allowed: tuple, what: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value not in allowed:
        raise ValidationError(f"{what} is one of {', '.join(f'{v:g}' for v in allowed)}")
    return value


def clean_appearance(change: Any) -> dict:
    """The change, checked: text, space, colours ({home|work|both: '#rrggbb' or None}) and same. Raises ValidationError."""
    if not isinstance(change, dict):
        raise ValidationError("Send the changes as an object")
    out: dict = {}
    for key, value in change.items():
        if key == "text":
            out["text"] = _number(value, TEXT, "Text size")
        elif key == "space":
            out["space"] = _number(value, SPACE, "Spacing")
        elif key == "same":
            if not isinstance(value, bool):
                raise ValidationError("Same colour everywhere is on or off")
            out["same"] = value
        elif key == "colours":
            if not isinstance(value, dict) or any(k not in CONTEXTS for k in value):
                raise ValidationError("Colours are for home, work and both")
            for k, v in value.items():
                if v is not None and not (isinstance(v, str) and HEX.match(v)):
                    raise ValidationError("A colour is written #rrggbb")
            out["colours"] = {k: (v.lower() if v else None) for k, v in value.items()}
        else:
            raise ValidationError(f"Appearance has no {key}")
    return out


def save(db, user_id: str | None, change: Any) -> dict:
    clean = clean_appearance(change)
    now = appearance_of(db, user_id)
    colours = {**now["colours"], **clean.pop("colours", {})}
    now.update(clean)
    now["colours"] = colours
    db.kv_set(_key(user_id), now)
    return now
