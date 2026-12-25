"""Medicine names (health)
For: the medicines in health.db by id and name, for connections, quickly and without changing anything.
Remember: only Everything accounts may be shown what this gives; callers check before they show it."""

from __future__ import annotations

from pathlib import Path

from .view import ReadOnly


def medicine_names(path: Path | None) -> dict[int, str]:
    """{tracker id: name} for each medicine still shown, or {} when there's no health log."""
    if not path or not Path(path).exists():
        return {}
    db = ReadOnly(Path(path))
    try:
        with db.connect() as conn:
            row = conn.execute("SELECT id FROM users ORDER BY id LIMIT 1").fetchone()
        if not row:
            return {}
        return {int(t["id"]): t["name"] for t in db.list_trackers(row[0]) if t["kind"] == "medication"}
    except Exception:  # noqa: BLE001  a half-copied log reads as none yet
        return {}
