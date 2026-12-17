"""SQLite storage with simple, ordered migrations.

The database lives in the app's /data folder, so Home Assistant backups include it.
Each migration runs once, in order, and the applied version is stored in
PRAGMA user_version. Never edit a migration that has run: add a new one at the end.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

MIGRATIONS: list[str] = [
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
]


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

    def migrate(self) -> int:
        version = self.schema_version()
        for number, sql in enumerate(MIGRATIONS, start=1):
            if number <= version:
                continue
            with self.tx():
                for statement in _split(sql):
                    self.conn.execute(statement)
                self.conn.execute(f"PRAGMA user_version = {number}")
        return self.schema_version()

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
