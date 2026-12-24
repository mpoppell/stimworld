"""Accounts (access)
For: each Home Assistant account that has opened Stimworld, its level, and what's assigned to it.
Remember: a new account starts at nothing, except the very first Everything account; the last Everything account can't be lowered."""

from __future__ import annotations

from datetime import datetime
from typing import Callable

from ..db import Database
from ..work import ValidationError

LEVELS = ("everything", "assigned", "nothing")
ASSIGNABLE = ("task", "thing")  # places are things in the register


class Accounts:
    def __init__(self, db: Database, clock: Callable[[], datetime]) -> None:
        self.db = db
        self.clock = clock

    def seen(self, user_id: str, name: str, presence_user: str | None) -> dict:
        """Called on every request from an account. presence_user is the account of the person in
        Settings → presence, or None when Home Assistant has no such person with an account."""
        now = self.clock().isoformat(timespec="seconds")
        name = " ".join(str(name or "").split())[:80]
        with self.db.tx():
            row = self.db.one("SELECT * FROM accounts WHERE user_id = ?", (user_id,))
            if row:
                self.db.run("UPDATE accounts SET name = ?, last_seen = ? WHERE user_id = ?",
                            (name or row["name"], now, user_id))
            else:
                anyone_full = self.db.one("SELECT 1 FROM accounts WHERE level = 'everything'")
                first = user_id == presence_user or (presence_user is None and not anyone_full)
                self.db.run("INSERT INTO accounts (user_id, name, level, first_seen, last_seen) VALUES (?, ?, ?, ?, ?)",
                            (user_id, name, "everything" if first else "nothing", now, now))
        return self.db.one("SELECT * FROM accounts WHERE user_id = ?", (user_id,))

    def level(self, user_id: str) -> str:
        row = self.db.one("SELECT level FROM accounts WHERE user_id = ?", (user_id,))
        return row["level"] if row else "nothing"

    def all(self) -> list[dict]:
        return self.db.all("SELECT user_id, name, level, first_seen, last_seen FROM accounts ORDER BY name COLLATE NOCASE, user_id")

    def set_level(self, user_id: str, level: str) -> None:
        if level not in LEVELS:
            raise ValidationError("A level is Everything, Assigned or Nothing")
        with self.db.tx():
            if not self.db.one("SELECT 1 FROM accounts WHERE user_id = ?", (user_id,)):
                raise ValidationError("That account hasn't opened Stimworld yet")
            others = self.db.one("SELECT COUNT(*) AS n FROM accounts WHERE level = 'everything' AND user_id != ?", (user_id,))["n"]
            if level != "everything" and others == 0:
                raise ValidationError("Someone has to keep Everything, so give another account Everything first")
            self.db.run("UPDATE accounts SET level = ? WHERE user_id = ?", (level, user_id))

    def assign(self, kind: str, end_id: int, user_ids: list[str]) -> None:
        if kind not in ASSIGNABLE:
            raise ValidationError("Only tasks, places and things can be assigned")
        ids = list(dict.fromkeys(str(u) for u in user_ids))
        known = {r["user_id"] for r in self.db.all("SELECT user_id FROM accounts")}
        if any(u not in known for u in ids):
            raise ValidationError("Assign only to accounts that have opened Stimworld")
        with self.db.tx():
            self.db.run("DELETE FROM assigned WHERE end_kind = ? AND end_id = ?", (kind, end_id))
            for u in ids:
                self.db.run("INSERT INTO assigned (end_kind, end_id, user_id) VALUES (?, ?, ?)", (kind, end_id, u))

    def assigned_to(self, kind: str, end_id: int) -> list[str]:
        return [r["user_id"] for r in self.db.all(
            "SELECT user_id FROM assigned WHERE end_kind = ? AND end_id = ? ORDER BY user_id", (kind, end_id))]

    def assigned_of(self, user_id: str) -> set[tuple[str, int]]:
        return {(r["end_kind"], r["end_id"]) for r in self.db.all("SELECT end_kind, end_id FROM assigned WHERE user_id = ?", (user_id,))}

    def all_assigned(self) -> dict[tuple[str, int], list[str]]:
        out: dict[tuple[str, int], list[str]] = {}
        for r in self.db.all("SELECT end_kind, end_id, user_id FROM assigned ORDER BY user_id"):
            out.setdefault((r["end_kind"], r["end_id"]), []).append(r["user_id"])
        return out
