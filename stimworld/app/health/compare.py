"""Side by side (health)
For: checking, from each fresh copy, that Stimworld plans the same doses as Wellbeing, without sending anything; a week of results for Settings → Health.
Remember: it plans on a scratch copy, never on health.db. Schedules that wait on Home Assistant ("only on some days") are skipped and named, not guessed."""

from __future__ import annotations

import json
import sqlite3
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from .wellbeing.db import Database
from .wellbeing.engine import Engine
from .wellbeing.schedule import describe_time, schedule_settings

STATUS_FILE = "health-compare.json"
KEEP_DAYS = 14


def compare_plans(path: Path, tz: ZoneInfo, now: datetime) -> dict:
    today = now.astimezone(tz).date()
    days = (today.isoformat(), (today + timedelta(days=1)).isoformat())
    with tempfile.TemporaryDirectory() as scratch:
        mine = Path(scratch) / "plan.db"
        source, target = sqlite3.connect(f"file:{path}?mode=ro", uri=True), sqlite3.connect(mine)
        source.backup(target)  # includes anything still in the write-ahead log, unlike copying the file
        source.close(), target.close()
        conn = sqlite3.connect(mine)
        conn.row_factory = sqlite3.Row
        names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM trackers")}
        skipped, waiting = [], set()
        for r in conn.execute("SELECT tracker_id, settings FROM schedules WHERE enabled = 1"):
            if schedule_settings(json.loads(r["settings"])).get("only_when"):
                waiting.add(r["tracker_id"])
                skipped.append(f"{names.get(r['tracker_id'], 'A medicine')} (only on some days, which needs Home Assistant)")
        theirs = _plan(conn, days, waiting)
        with conn:
            conn.execute("DELETE FROM doses WHERE status = 'scheduled'")
        conn.close()
        e = Engine(Database(mine), None, tz, clock=lambda: now)
        with e.db.connect() as c:
            e._generate(c, now)
        conn = sqlite3.connect(mine)
        conn.row_factory = sqlite3.Row
        ours = _plan(conn, days, waiting)
        conn.close()
    differences = [f"{names.get(t, 'A medicine')} on {day}: Stimworld plans {describe_time(hm)}, Wellbeing doesn't"
                   for t, day, hm, _ in sorted(ours - theirs)]
    differences += [f"{names.get(t, 'A medicine')} on {day}: Wellbeing plans {describe_time(hm)}, Stimworld doesn't"
                    for t, day, hm, _ in sorted(theirs - ours)]
    return {"compared": len(ours | theirs), "differences": differences, "skipped": sorted(skipped)}


def _plan(conn, days: tuple[str, str], waiting: set[int]) -> set[tuple]:
    rows = conn.execute(
        "SELECT tracker_id, local_day, local_time, quantity FROM doses "
        "WHERE local_day IN (?, ?) AND status != 'cancelled'", days)
    return {(r["tracker_id"], r["local_day"], r["local_time"], r["quantity"]) for r in rows if r["tracker_id"] not in waiting}


class Compare:
    """Runs after each fresh copy and keeps each day's result."""

    def __init__(self, data_dir: Path, tz: ZoneInfo, clock) -> None:
        self.data_dir, self.tz, self.clock = Path(data_dir), tz, clock

    def run(self) -> dict | None:
        path = self.data_dir / "health.db"
        if not path.exists():
            return None
        now = self.clock()
        result = compare_plans(path, self.tz, now)
        status = self.status() or {"days": {}}
        day = now.astimezone(self.tz).date().isoformat()
        runs = status["days"].get(day, {}).get("runs", 0) + 1
        status["days"][day] = {**result, "runs": runs, "at": now.isoformat(timespec="seconds")}
        status["days"] = dict(sorted(status["days"].items())[-KEEP_DAYS:])
        (self.data_dir / STATUS_FILE).write_text(json.dumps(status))
        return result

    def status(self) -> dict | None:
        try:
            return json.loads((self.data_dir / STATUS_FILE).read_text())
        except (OSError, ValueError):
            return None
