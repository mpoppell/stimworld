"""SQLite storage with simple, ordered migrations.

The database lives in the app's /data folder, so Home Assistant backups include it.
Each migration runs once, in order, and the applied version is stored in
PRAGMA user_version. Never edit a migration that has run: add a new one at the end.
"""

from __future__ import annotations

import json
import logging
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Callable, Iterator

log = logging.getLogger(__name__)

MIGRATIONS: list[str | Callable[[sqlite3.Connection], None]] = [
    # 1: streams, items, time, activity and undo
    """
    CREATE TABLE kv (
        key    TEXT PRIMARY KEY,
        value  TEXT NOT NULL
    );

    -- A group of related work. Each stream belongs to Home or Work.
    CREATE TABLE streams (
        id           INTEGER PRIMARY KEY,
        key          TEXT NOT NULL UNIQUE,
        name         TEXT NOT NULL,
        context      TEXT NOT NULL CHECK (context IN ('home', 'work')),
        color        TEXT NOT NULL DEFAULT '#6c757d',
        sort_order   INTEGER NOT NULL DEFAULT 0,
        archived     INTEGER NOT NULL DEFAULT 0,
        todo_entity  TEXT,            -- a Home Assistant to-do list kept in step with this stream
        created_at   TEXT NOT NULL
    );

    -- One unit of work. key never changes: local:task:7 or ha_todo:todo.shopping_list:<uid>
    CREATE TABLE items (
        id                  INTEGER PRIMARY KEY,
        key                 TEXT NOT NULL UNIQUE,
        source              TEXT NOT NULL DEFAULT 'local',
        source_id           TEXT,
        kind                TEXT NOT NULL DEFAULT 'task',
        title               TEXT NOT NULL,
        description         TEXT NOT NULL DEFAULT '',
        link                TEXT,
        importance          TEXT NOT NULL DEFAULT 'normal'
                            CHECK (importance IN ('critical', 'high', 'normal', 'low')),
        primary_stream_id   INTEGER REFERENCES streams(id) ON DELETE SET NULL,
        planned_day         TEXT,     -- YYYY-MM-DD
        planned_week        TEXT,     -- YYYY-MM-DD of the Monday, for work planned on a week without a day
        due                 TEXT,     -- from the source, date or date-time
        remind_at           TEXT,
        reminded_at         TEXT,
        focus_day           TEXT,     -- Focus counts only on this day
        in_progress         INTEGER NOT NULL DEFAULT 0,
        waiting             INTEGER NOT NULL DEFAULT 0,
        watching            INTEGER NOT NULL DEFAULT 0,
        ongoing             INTEGER NOT NULL DEFAULT 0,
        weight              REAL,     -- the shared priority order; NULL sorts after ordered items
        status              TEXT NOT NULL DEFAULT 'open'
                            CHECK (status IN ('open', 'done', 'archived', 'gone')),
        completed_at        TEXT,
        completed_by        TEXT,     -- app or the source
        created_at          TEXT NOT NULL,
        updated_at          TEXT NOT NULL,
        -- the source's values as last seen, to tell its changes from ours
        source_title        TEXT,
        source_description  TEXT,
        source_status       TEXT,
        source_due          TEXT,
        source_seen_at      TEXT,
        extra               TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX items_status ON items (status);
    CREATE INDEX items_source ON items (source, source_id);

    CREATE TABLE item_streams (
        item_id    INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        stream_id  INTEGER NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
        PRIMARY KEY (item_id, stream_id)
    );

    -- Time spent: one row per run of a timer or a pomodoro focus round.
    CREATE TABLE time_entries (
        id          INTEGER PRIMARY KEY,
        item_id     INTEGER REFERENCES items(id) ON DELETE SET NULL,
        context     TEXT,
        kind        TEXT NOT NULL,    -- timer or pomodoro
        intent      TEXT,
        started_at  TEXT NOT NULL,
        ended_at    TEXT
    );
    CREATE INDEX time_item ON time_entries (item_id);
    CREATE INDEX time_started ON time_entries (started_at);

    -- What happened, in order. Saved changes, not keystrokes.
    CREATE TABLE activity (
        id       INTEGER PRIMARY KEY,
        at       TEXT NOT NULL,
        kind     TEXT NOT NULL,
        item_id  INTEGER REFERENCES items(id) ON DELETE SET NULL,
        data     TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX activity_at ON activity (at);

    -- Reversible actions: what they changed, so Undo can put it back.
    CREATE TABLE undo (
        id     INTEGER PRIMARY KEY,
        at     TEXT NOT NULL,
        label  TEXT NOT NULL,
        data   TEXT NOT NULL,
        used   INTEGER NOT NULL DEFAULT 0
    );
    """,
    # 2: Asana. A local copy of the tasks assigned to you (the feed), and two item columns
    # for ordering work from a source: its priority score and when the source last changed it.
    """
    ALTER TABLE items ADD COLUMN source_rank REAL;
    ALTER TABLE items ADD COLUMN source_updated_at TEXT;

    CREATE TABLE asana_tasks (
        gid          TEXT PRIMARY KEY,
        data         TEXT NOT NULL,
        modified_at  TEXT,
        completed    INTEGER NOT NULL DEFAULT 0,
        parent_gid   TEXT,
        seen_at      TEXT NOT NULL
    );
    CREATE INDEX asana_parent ON asana_tasks (parent_gid);
    """,
    # 3: connections between tasks: subtasks, dependencies, what a task leads to (a task or a
    # calendar event), and plain links. See links.py.
    """
    CREATE TABLE links (
        id             INTEGER PRIMARY KEY,
        kind           TEXT NOT NULL,
        item_id        INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        target_id      INTEGER REFERENCES items(id) ON DELETE CASCADE,
        event_key      TEXT,
        event_title    TEXT,
        event_start    TEXT,
        event_all_day  INTEGER NOT NULL DEFAULT 0,
        lead_days      INTEGER,
        auto_waiting   INTEGER NOT NULL DEFAULT 0,
        created_at     TEXT NOT NULL
    );
    CREATE INDEX links_item ON links (item_id);
    CREATE INDEX links_target ON links (target_id);
    """,
    # 4: connections that come from Asana (its subtasks and dependencies) follow Asana; yours stay.
    "ALTER TABLE links ADD COLUMN origin TEXT;",
    # 5: Asana tasks that yours depend on (or that depend on yours) but aren't yours: read for
    # showing what's in the way, never brought in as tasks.
    """
    CREATE TABLE asana_refs (
        gid         TEXT PRIMARY KEY,
        data        TEXT NOT NULL,
        fetched_at  TEXT NOT NULL
    );
    """,
    # 6: planning the day: a time on the planned day, and how long a task should take (minutes).
    "ALTER TABLE items ADD COLUMN planned_time TEXT; ALTER TABLE items ADD COLUMN estimate INTEGER;",
    # 7: the register (the Blueprint): places and things in one tree, the ties between them,
    # and where a task is.
    """
    CREATE TABLE things (
        id          INTEGER PRIMARY KEY,
        kind        TEXT NOT NULL,            -- home, floor, room, zone, outside, place, person, thing, plant, group
        name        TEXT NOT NULL,
        parent_id   INTEGER REFERENCES things(id) ON DELETE SET NULL,
        sort_order  REAL NOT NULL DEFAULT 0,
        status      TEXT NOT NULL DEFAULT 'owned',   -- owned, wishlist, sell, gone
        details     TEXT NOT NULL DEFAULT '{}',      -- JSON: sizes, purchase, warranty, notes and so on
        airtable_id TEXT UNIQUE,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
    );
    CREATE INDEX things_parent ON things(parent_id);
    CREATE TABLE ties (
        id         INTEGER PRIMARY KEY,
        kind       TEXT NOT NULL,             -- connects_via, member_of, lent_to
        from_id    INTEGER NOT NULL REFERENCES things(id) ON DELETE CASCADE,
        to_id      INTEGER NOT NULL REFERENCES things(id) ON DELETE CASCADE,
        note       TEXT,
        created_at TEXT NOT NULL,
        UNIQUE (kind, from_id, to_id)
    );
    ALTER TABLE items ADD COLUMN thing_id INTEGER REFERENCES things(id) ON DELETE SET NULL;
    """,
    # 8: files (photos, receipts, warranties, manuals) on tasks, places and things. The file itself is in
    # Airtable; Stimworld keeps a thumbnail beside the database.
    """
    CREATE TABLE files (
        id           INTEGER PRIMARY KEY,
        owner_kind   TEXT NOT NULL,           -- thing or task
        owner_id     INTEGER NOT NULL,
        name         TEXT NOT NULL,
        kind         TEXT NOT NULL DEFAULT 'Photo',
        content_type TEXT,
        airtable_id  TEXT,
        airtable_url TEXT,
        created_at   TEXT NOT NULL
    );
    CREATE INDEX files_owner ON files(owner_kind, owner_id);
    """,
    # 9: which rule has already added a task for which occasion, so none is added twice
    """
    CREATE TABLE rule_runs (
        rule_id    TEXT NOT NULL,
        key        TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (rule_id, key)
    );
    """,
    # 10: one connections list for everything (tasks, places and things, meetings), and meetings
    # remembered once something connects to them. Task links, Blueprint ties and each task's place
    # move in; leads-to calendar events become meetings. The old tables stay, unused, for now.
    lambda conn: _move_to_connections(conn),
    # 11: access rules. Each Home Assistant account has a level (everything, assigned or nothing);
    # tasks, places and things can be assigned to accounts and marked Health.
    """
    CREATE TABLE accounts (
        user_id     TEXT PRIMARY KEY,
        name        TEXT NOT NULL DEFAULT '',
        level       TEXT NOT NULL DEFAULT 'nothing' CHECK (level IN ('everything', 'assigned', 'nothing')),
        first_seen  TEXT NOT NULL,
        last_seen   TEXT NOT NULL
    );
    CREATE TABLE assigned (
        end_kind    TEXT NOT NULL CHECK (end_kind IN ('task', 'thing')),
        end_id      INTEGER NOT NULL,
        user_id     TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
        PRIMARY KEY (end_kind, end_id, user_id)
    );
    CREATE INDEX assigned_by_user ON assigned (user_id);
    ALTER TABLE items ADD COLUMN health INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE things ADD COLUMN health INTEGER NOT NULL DEFAULT 0;
    """,
    # 12: a task waiting on a meeting goes ahead once you answer Ready after it (met); asked is the meeting end last
    # asked about. A task an Assigned account adds is also seen through what it connects to.
    """
    ALTER TABLE connections ADD COLUMN met INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE connections ADD COLUMN asked TEXT;
    ALTER TABLE items ADD COLUMN shared_by_connections INTEGER NOT NULL DEFAULT 0;
    """,
    # 13: the new-work inbox: when a task arrived from outside, and the day Later brings it back
    """
    ALTER TABLE items ADD COLUMN inbox TEXT;
    ALTER TABLE items ADD COLUMN inbox_after TEXT;
    """,
    # 14: the calendar reads each task's first reminder of the last weeks
    """
    CREATE INDEX activity_reminded ON activity (kind, item_id, at);
    """,
]

_CONNECTIONS_SCHEMA = """
CREATE TABLE meetings (
    id           INTEGER PRIMARY KEY,
    title        TEXT NOT NULL,
    start        TEXT,
    end          TEXT,
    all_day      INTEGER NOT NULL DEFAULT 0,
    calendar     TEXT,
    event_key    TEXT,                 -- one occurrence's agenda id
    series_key   TEXT,                 -- set for "Every one": calendar:uid
    done         INTEGER NOT NULL DEFAULT 0,
    off_calendar INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);
CREATE TABLE connections (
    id             INTEGER PRIMARY KEY,
    kind           TEXT NOT NULL,      -- connected, dependency, subtask, leads_to, where, get, connects_via, member_of, lent_to
    a_kind         TEXT NOT NULL,      -- task, thing, meeting
    a_id           INTEGER NOT NULL,
    b_kind         TEXT NOT NULL,
    b_id           INTEGER NOT NULL,
    ticked         INTEGER NOT NULL DEFAULT 0,
    ticked_changed INTEGER NOT NULL DEFAULT 0,
    main           INTEGER NOT NULL DEFAULT 0,
    auto_waiting   INTEGER NOT NULL DEFAULT 0,
    lead_days      INTEGER,
    origin         TEXT,
    note           TEXT,
    created_at     TEXT NOT NULL,
    UNIQUE (kind, a_kind, a_id, b_kind, b_id)
);
CREATE INDEX connections_a ON connections (a_kind, a_id);
CREATE INDEX connections_b ON connections (b_kind, b_id)
"""

_MOVE_LINKS = """
INSERT OR IGNORE INTO connections (kind, a_kind, a_id, b_kind, b_id, auto_waiting, lead_days, origin, created_at)
SELECT CASE kind WHEN 'linked' THEN 'connected' ELSE kind END, 'task', item_id, 'task', target_id,
       auto_waiting, lead_days, origin, created_at
FROM links WHERE target_id IS NOT NULL
"""
_MOVE_EVENTS = """
INSERT INTO meetings (title, start, all_day, calendar, event_key, created_at, updated_at)
SELECT event_title, event_start, event_all_day,
       CASE WHEN instr(event_key, ':') > 0 THEN substr(event_key, 1, instr(event_key, ':') - 1) END,
       event_key, MIN(created_at), MIN(created_at)
FROM links WHERE kind = 'leads_to' AND target_id IS NULL AND event_key IS NOT NULL GROUP BY event_key
"""
_MOVE_EVENT_LINKS = """
INSERT OR IGNORE INTO connections (kind, a_kind, a_id, b_kind, b_id, lead_days, created_at)
SELECT 'leads_to', 'task', l.item_id, 'meeting', m.id, l.lead_days, l.created_at
FROM links l JOIN meetings m ON m.event_key = l.event_key
WHERE l.kind = 'leads_to' AND l.target_id IS NULL
"""
_MOVE_TIES = """
INSERT OR IGNORE INTO connections (kind, a_kind, a_id, b_kind, b_id, note, created_at)
SELECT kind, 'thing', from_id, 'thing', to_id, note, created_at FROM ties
"""
_MOVE_WHERES = """
SELECT 'where', 'task', id, 'thing', thing_id, 1, updated_at FROM items WHERE thing_id IS NOT NULL
"""


def _move_to_connections(conn: sqlite3.Connection) -> None:
    for statement in _split(_CONNECTIONS_SCHEMA):
        conn.execute(statement)
    n = lambda sql: conn.execute(sql).fetchone()[0]  # noqa: E731
    # what should arrive: each distinct connection once (the old tables didn't stop a row being saved twice)
    raw = n("SELECT COUNT(*) FROM links WHERE target_id IS NOT NULL OR event_key IS NOT NULL")
    expected = (n("SELECT COUNT(*) FROM (SELECT DISTINCT CASE kind WHEN 'linked' THEN 'connected' ELSE kind END, "
                  "item_id, target_id FROM links WHERE target_id IS NOT NULL)")
                + n("SELECT COUNT(*) FROM (SELECT DISTINCT item_id, event_key FROM links "
                    "WHERE kind = 'leads_to' AND target_id IS NULL AND event_key IS NOT NULL)")
                + n("SELECT COUNT(*) FROM ties") + n("SELECT COUNT(*) FROM items WHERE thing_id IS NOT NULL"))
    doubles = raw + n("SELECT COUNT(*) FROM ties") + n("SELECT COUNT(*) FROM items WHERE thing_id IS NOT NULL") - expected
    for sql in (_MOVE_LINKS, _MOVE_EVENTS, _MOVE_EVENT_LINKS, _MOVE_TIES):
        conn.execute(sql)
    conn.execute("INSERT OR IGNORE INTO connections (kind, a_kind, a_id, b_kind, b_id, main, created_at) " + _MOVE_WHERES)
    moved = n("SELECT COUNT(*) FROM connections")
    if moved != expected:
        raise RuntimeError(f"Connections didn't move cleanly ({moved} of {expected}); nothing was changed")
    log.info("Moved %d connections and %d meetings%s", moved, n("SELECT COUNT(*) FROM meetings"),
             f" ({doubles} saved twice before, kept once)" if doubles else "")


class NotFound(LookupError):
    """Asked for something that isn't there."""


class Conflict(Exception):
    """The saved value changed since it was read."""


def row_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


class Database:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        self._lock = threading.RLock()
        self.conn = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.conn.execute("PRAGMA journal_mode = WAL")

    def schema_version(self) -> int:
        return self.conn.execute("PRAGMA user_version").fetchone()[0]

    def migrate(self, upto: int | None = None) -> int:
        version = self.schema_version()
        if 0 < version < 10 and (upto is None or upto >= 10):
            self.backup(self.path.with_name(self.path.name + ".before-connections"))
        for number, step in enumerate(MIGRATIONS, start=1):
            if number <= version or (upto is not None and number > upto):
                continue
            with self.tx():
                if callable(step):
                    step(self.conn)
                else:
                    for statement in _split(step):
                        self.conn.execute(statement)
                self.conn.execute(f"PRAGMA user_version = {number}")
        return self.schema_version()

    def backup(self, to: Path) -> None:
        """A copy of the whole database, taken safely while it's open."""
        with self._lock, sqlite3.connect(to) as copy:
            self.conn.backup(copy)

    @contextmanager
    def tx(self) -> Iterator[sqlite3.Connection]:
        """One transaction. Nested calls join the outer one."""
        with self._lock:
            if self.conn.in_transaction:
                yield self.conn
                return
            self.conn.execute("BEGIN IMMEDIATE")
            try:
                yield self.conn
            except BaseException:
                self.conn.execute("ROLLBACK")
                raise
            else:
                self.conn.execute("COMMIT")

    def one(self, sql: str, params: tuple | dict = ()) -> dict | None:
        with self._lock:
            return row_dict(self.conn.execute(sql, params).fetchone())

    def all(self, sql: str, params: tuple | dict = ()) -> list[dict]:
        with self._lock:
            return [dict(r) for r in self.conn.execute(sql, params).fetchall()]

    def run(self, sql: str, params: tuple | dict = ()) -> sqlite3.Cursor:
        with self._lock:
            return self.conn.execute(sql, params)

    # ----- key/value store for settings and small state -----

    def kv_get(self, key: str, default: Any = None) -> Any:
        row = self.one("SELECT value FROM kv WHERE key = ?", (key,))
        if not row:
            return default
        try:
            return json.loads(row["value"])
        except ValueError:
            return default

    def kv_set(self, key: str, value: Any) -> None:
        if value is None:
            self.run("DELETE FROM kv WHERE key = ?", (key,))
        else:
            self.run("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (key, json.dumps(value)))

    def close(self) -> None:
        with self._lock:
            self.conn.close()


def _split(sql: str) -> list[str]:
    """Statements in a migration. Comments are dropped; none of ours has ; inside a string."""
    lines = [line.split("--", 1)[0] for line in sql.splitlines()]
    return [s.strip() for s in "\n".join(lines).split(";") if s.strip()]
