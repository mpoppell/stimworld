"""Database changes (db)
For: every change to the database, in the order they run.
Remember: a new change goes at the end; never edit one that has already run."""

from __future__ import annotations

MIGRATIONS: list[str] = [
    # 1: people who use the app, keyed by their Home Assistant user id
    """
    CREATE TABLE users (
        id            TEXT PRIMARY KEY,
        username      TEXT,
        display_name  TEXT,
        first_seen    TEXT NOT NULL,
        last_seen     TEXT NOT NULL
    );
    """,
    # 2: trackers and logged entries
    """
    ALTER TABLE users ADD COLUMN seeded INTEGER NOT NULL DEFAULT 0;

    CREATE TABLE trackers (
        id          INTEGER PRIMARY KEY,
        user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        key         TEXT NOT NULL,
        kind        TEXT NOT NULL,
        name        TEXT NOT NULL,
        emoji       TEXT,
        group_name  TEXT NOT NULL DEFAULT '',
        config      TEXT NOT NULL DEFAULT '{}',
        frequency   TEXT NOT NULL,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        hidden      INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL,
        UNIQUE (user_id, key)
    );

    CREATE TABLE entries (
        id          INTEGER PRIMARY KEY,
        user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tracker_id  INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        day         TEXT NOT NULL,
        logged_at   TEXT NOT NULL,
        value_num   REAL,
        value_json  TEXT,
        note        TEXT,
        source      TEXT NOT NULL DEFAULT 'app',
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
    );

    CREATE INDEX entries_user_day ON entries (user_id, day);
    CREATE INDEX entries_tracker_day ON entries (tracker_id, day);
    """,
    # 3: reminders. A schedule says when a medication is due; each due time
    # becomes a dose; a reminder is the notification that asks about one or more doses.
    """
    CREATE TABLE person_settings (
        user_id   TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        settings  TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE schedules (
        tracker_id   INTEGER PRIMARY KEY REFERENCES trackers(id) ON DELETE CASCADE,
        user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        enabled      INTEGER NOT NULL DEFAULT 1,
        settings     TEXT NOT NULL DEFAULT '{}',
        active_from  TEXT NOT NULL,
        updated_at   TEXT NOT NULL
    );

    CREATE TABLE reminders (
        id              INTEGER PRIMARY KEY,
        user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind            TEXT NOT NULL DEFAULT 'dose',
        due_at          TEXT NOT NULL,
        status          TEXT NOT NULL,
        next_at         TEXT,
        sends           INTEGER NOT NULL DEFAULT 0,
        escalated       INTEGER NOT NULL DEFAULT 0,
        announced       INTEGER NOT NULL DEFAULT 0,
        last_call_sent  INTEGER NOT NULL DEFAULT 0,
        answered_at     TEXT,
        created_at      TEXT NOT NULL,
        updated_at      TEXT NOT NULL
    );
    CREATE INDEX reminders_status ON reminders (status, next_at);

    CREATE TABLE doses (
        id           INTEGER PRIMARY KEY,
        user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tracker_id   INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        due_at       TEXT NOT NULL,
        local_day    TEXT NOT NULL,
        local_time   TEXT NOT NULL,
        latest_at    TEXT,
        status       TEXT NOT NULL,
        reminder_id  INTEGER REFERENCES reminders(id) ON DELETE SET NULL,
        entry_id     INTEGER REFERENCES entries(id) ON DELETE SET NULL,
        reason       TEXT,
        resolved_at  TEXT,
        resolved_by  TEXT,
        UNIQUE (tracker_id, due_at)
    );
    CREATE INDEX doses_status ON doses (status, due_at);
    CREATE INDEX doses_user_day ON doses (user_id, local_day);
    """,
    # 4: doses timed from another dose ("7 hours after Vyvanse"). anchor_entry_id is
    # the logged dose it was timed from; if that entry is undone the dose goes too.
    """
    ALTER TABLE doses ADD COLUMN derived INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE doses ADD COLUMN anchor_entry_id INTEGER REFERENCES entries(id) ON DELETE SET NULL;
    CREATE INDEX doses_anchor ON doses (anchor_entry_id);
    """,
    # 5: check-in reminders ("time to check in"), one row per scheduled reminder time
    """
    CREATE TABLE checkins (
        id           INTEGER PRIMARY KEY,
        user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        due_at       TEXT NOT NULL,
        local_day    TEXT NOT NULL,
        local_time   TEXT NOT NULL,
        status       TEXT NOT NULL,
        reminder_id  INTEGER REFERENCES reminders(id) ON DELETE SET NULL,
        entry_id     INTEGER REFERENCES entries(id) ON DELETE SET NULL,
        resolved_at  TEXT,
        resolved_by  TEXT,
        UNIQUE (user_id, due_at)
    );
    CREATE INDEX checkins_status ON checkins (status, due_at);
    """,
    # 6: Mood and Energy move to a 1–10 scale (existing answers rescaled), Water gets a
    # daily goal, and reminders can carry extra details (how much water was logged).
    """
    ALTER TABLE reminders ADD COLUMN payload TEXT;

    UPDATE entries SET value_num = CAST(((value_num - 1) * 9.0 / 4 + 1) + 0.5 AS INTEGER)
    WHERE tracker_id IN (
        SELECT id FROM trackers WHERE key IN ('mood', 'energy') AND kind = 'rating'
        AND json_extract(config, '$.min') = 1 AND json_extract(config, '$.max') = 5);

    UPDATE trackers SET config = json('{"min": 1, "max": 10, "labels": ["Awful", "Very bad", "Bad", "Poor", "Meh", "Okay", "Fine", "Good", "Very good", "Great"]}')
    WHERE key = 'mood' AND kind = 'rating'
      AND json_extract(config, '$.min') = 1 AND json_extract(config, '$.max') = 5;

    UPDATE trackers SET config = json('{"min": 1, "max": 10, "labels": ["Exhausted", "Drained", "Very low", "Low", "Flat", "Okay", "Fair", "Good", "High", "Buzzing"]}')
    WHERE key = 'energy' AND kind = 'rating'
      AND json_extract(config, '$.min') = 1 AND json_extract(config, '$.max') = 5;

    UPDATE trackers SET config = json_set(config, '$.goal', 8)
    WHERE key = 'water' AND kind = 'factor' AND json_extract(config, '$.mode') = 'count'
      AND json_extract(config, '$.goal') IS NULL;
    """,
    # 7: the medications section is called Meds/Supplements, as in Bearable
    """
    UPDATE trackers SET group_name = 'Meds/Supplements' WHERE kind = 'medication' AND group_name = 'Medications';
    """,
    # 8: each reminder time can have its own amount (half a tablet at 7pm, one at 10pm).
    # NULL means the medication's usual number.
    """
    ALTER TABLE doses ADD COLUMN quantity REAL;
    """,
    # 9: medication supply (how many are left, refills, repeats, script expiry) and which
    # supply warnings have already been sent, so each is sent once.
    """
    CREATE TABLE supplies (
        tracker_id   INTEGER PRIMARY KEY REFERENCES trackers(id) ON DELETE CASCADE,
        user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        settings     TEXT NOT NULL DEFAULT '{}',
        updated_at   TEXT NOT NULL
    );
    CREATE TABLE supply_alerts (
        tracker_id   INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        kind         TEXT NOT NULL,
        sent_at      TEXT NOT NULL,
        PRIMARY KEY (tracker_id, kind)
    );
    """,
    # 10: nights of sleep from Home Assistant (Sleep as Android or Android's sleep detection),
    # kept here because Home Assistant only keeps detailed history for about ten days.
    """
    CREATE TABLE sleep_nights (
        id           INTEGER PRIMARY KEY,
        user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        tracker_id   INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        night        TEXT NOT NULL,
        start_at     TEXT NOT NULL,
        end_at       TEXT NOT NULL,
        phases       TEXT NOT NULL,
        source       TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        UNIQUE (tracker_id, start_at)
    );
    CREATE INDEX sleep_nights_night ON sleep_nights (tracker_id, night);
    """,
    # 11: how an estimated night was worked out ("Lights out 11:40pm", ...), as JSON
    """
    ALTER TABLE sleep_nights ADD COLUMN why TEXT;
    """,
    # 12: Three good things, and a Mindful minute habit for the breathing exercise, for people
    # who already have their items (new people get them with the rest).
    """
    INSERT OR IGNORE INTO trackers (user_id, key, kind, name, emoji, group_name, config, frequency, sort_order, hidden, created_at)
    SELECT u.id, 'good_things', 'gratitude', 'Three good things', '🌱', 'Reflect',
           '{"times": ["12:30", "15:30", "21:30"], "remind": false}', 'many',
           COALESCE((SELECT MAX(sort_order) FROM trackers t WHERE t.user_id = u.id), 0) + 10, 0, strftime('%Y-%m-%dT%H:%M:%S+00:00', 'now')
    FROM users u WHERE u.seeded = 1
      AND NOT EXISTS (SELECT 1 FROM trackers t WHERE t.user_id = u.id AND t.kind = 'gratitude');
    INSERT OR IGNORE INTO trackers (user_id, key, kind, name, emoji, group_name, config, frequency, sort_order, hidden, created_at)
    SELECT u.id, 'mindful', 'factor', 'Mindful minute', '🧘', 'Lifestyle', '{"mode": "bool"}', 'daily',
           COALESCE((SELECT MAX(sort_order) FROM trackers t WHERE t.user_id = u.id), 0) + 10, 0, strftime('%Y-%m-%dT%H:%M:%S+00:00', 'now')
    FROM users u WHERE u.seeded = 1
      AND NOT EXISTS (SELECT 1 FROM trackers t WHERE t.user_id = u.id AND t.key = 'mindful');
    """,
    # 13: when each person woke up, for medications due "when I wake up".
    # source: charger (came off the charger in the morning) or you (tapped "I'm up").
    """
    CREATE TABLE wake_days (
        user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day      TEXT NOT NULL,
        woke_at  TEXT NOT NULL,
        source   TEXT NOT NULL,
        PRIMARY KEY (user_id, day)
    );
    """,
    # 14: a Home Assistant switch that decides when someone is up (the integration's Awake
    # switch). While set, the app doesn't watch the charger itself.
    """
    CREATE TABLE wake_sources (
        user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        entity_id  TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    """,
    # 15: Sleep as Android's own record of each night (its phases, from Life Dashboard). Home
    # Assistant only ever has the latest one, and doesn't keep its phases in history, so each
    # is kept here as it's seen.
    """
    CREATE TABLE sleep_records (
        tracker_id  INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        start_at    TEXT NOT NULL,
        end_at      TEXT NOT NULL,
        phases      TEXT NOT NULL,
        updated_at  TEXT NOT NULL,
        PRIMARY KEY (tracker_id, start_at)
    );
    """,
    # 16: your trim of a night: only the time between start and end counts. Kept apart from the
    # night itself, so the night can still be updated from Home Assistant (and its phases kept).
    """
    CREATE TABLE sleep_trims (
        tracker_id  INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        night       TEXT NOT NULL,
        start_at    TEXT NOT NULL,
        end_at      TEXT NOT NULL,
        updated_at  TEXT NOT NULL,
        PRIMARY KEY (tracker_id, night)
    );
    """,
    # 17: refills and new scripts added to a Home Assistant to-do list, so each is added once,
    # moved when its date changes, and ticked off when it's dealt with.
    """
    CREATE TABLE supply_todos (
        tracker_id   INTEGER NOT NULL REFERENCES trackers(id) ON DELETE CASCADE,
        kind         TEXT NOT NULL,
        todo_list    TEXT NOT NULL,
        summary      TEXT NOT NULL,
        due          TEXT,
        added_at     TEXT NOT NULL,
        PRIMARY KEY (tracker_id, kind)
    );
    """,
    # 18: doses that are due, on the same to-do list as "Take X (8am)". uid is the list's own id for
    # the item, once read back, so ticking it off there can log the dose as taken.
    """
    CREATE TABLE dose_todos (
        dose_id      INTEGER PRIMARY KEY REFERENCES doses(id) ON DELETE CASCADE,
        todo_list    TEXT NOT NULL,
        summary      TEXT NOT NULL,
        uid          TEXT,
        added_at     TEXT NOT NULL
    );
    """,
    # 19: a refill or script reminder taken off the to-do list by hand stays off until things change;
    # what its description last said (to bring older items up to date).
    """
    ALTER TABLE supply_todos ADD COLUMN dismissed INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE supply_todos ADD COLUMN description TEXT;
    """,
    # 20: Medical: health issues, things to bring up, visits, vaccinations, records and the like,
    # each optionally on a part of the body. details holds what's particular to each kind.
    """
    CREATE TABLE medical_items (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind         TEXT NOT NULL,
        title        TEXT NOT NULL,
        status       TEXT,
        region       TEXT,
        start_day    TEXT,
        end_day      TEXT,
        due_day      TEXT,
        who          TEXT,
        notes        TEXT,
        details      TEXT NOT NULL DEFAULT '{}',
        pinned       INTEGER NOT NULL DEFAULT 0,
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL
    );
    CREATE INDEX medical_items_user ON medical_items (user_id, kind);
    """,
]
