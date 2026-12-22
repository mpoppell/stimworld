"""Moving today's task links, Blueprint ties and task places into the one connections list."""
import sqlite3

import pytest

from app import db as dbmod
from app.db import Database

NOW = "2026-12-22T10:00:00+11:00"


def _v9(tmp_path):
    """A database as 0.30.0 left it, with one of each kind of connection."""
    d = Database(tmp_path / "stimworld.db")
    d.migrate(upto=9)
    run = d.run
    for i, title in enumerate(["Parent", "Child", "Blocker", "Blocked", "Mate", "Lead", "Next"], start=1):
        run("INSERT INTO items (id, key, title, status, created_at, updated_at) VALUES (?, ?, ?, 'open', ?, ?)",
            (i, f"t{i}", title, NOW, NOW))
    for i, (kind, name, parent) in enumerate([("room", "Garage", None), ("thing", "Drill", 1), ("thing", "Hub", 1),
                                               ("person", "Sam", None)], start=1):
        run("INSERT INTO things (id, kind, name, parent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            (i, kind, name, parent, NOW, NOW))
    links = [("subtask", 2, 1, None), ("dependency", 4, 3, "asana"), ("linked", 1, 5, None), ("leads_to", 6, 7, None)]
    for kind, a, b, origin in links:
        run("INSERT INTO links (kind, item_id, target_id, auto_waiting, origin, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (kind, a, b, 1 if kind == "dependency" else 0, origin, NOW))
    run("INSERT INTO links (kind, item_id, event_key, event_title, event_start, event_all_day, lead_days, created_at) "
        "VALUES ('leads_to', 6, 'calendar.pops:abc:2027-01-14', 'Dentist', '2027-01-14T10:30:00+11:00', 0, 2, ?)", (NOW,))
    for kind, a, b, note in [("connects_via", 2, 3, "Zigbee"), ("member_of", 2, 1, None), ("lent_to", 2, 4, None)]:
        run("INSERT INTO ties (kind, from_id, to_id, note, created_at) VALUES (?, ?, ?, ?, ?)", (kind, a, b, note, NOW))
    run("UPDATE items SET thing_id = 1 WHERE id IN (1, 2)")
    return d


def _rows(d, **where):
    clause = " AND ".join(f"{k} = ?" for k in where) or "1"
    return d.all(f"SELECT * FROM connections WHERE {clause}", tuple(where.values()))


def test_move_keeps_every_connection(tmp_path):
    d = _v9(tmp_path)
    assert d.migrate() >= 10
    assert len(_rows(d)) == 10  # 5 links (the event one becomes task→meeting) + 3 ties + 2 wheres
    dep = _rows(d, kind="dependency")[0]
    assert (dep["a_kind"], dep["a_id"], dep["b_kind"], dep["b_id"]) == ("task", 4, "task", 3)
    assert dep["origin"] == "asana" and dep["auto_waiting"] == 1
    sub = _rows(d, kind="subtask")[0]
    assert (sub["a_id"], sub["b_id"]) == (2, 1)
    m = d.one("SELECT * FROM meetings")
    assert (m["title"], m["start"], m["event_key"]) == ("Dentist", "2027-01-14T10:30:00+11:00", "calendar.pops:abc:2027-01-14")
    lead = _rows(d, kind="leads_to", b_kind="meeting")[0]
    assert (lead["a_id"], lead["b_id"], lead["lead_days"]) == (6, m["id"], 2)
    assert len(_rows(d, kind="leads_to", b_kind="task")) == 1
    via = _rows(d, kind="connects_via")[0]
    assert (via["a_kind"], via["a_id"], via["b_kind"], via["b_id"], via["note"]) == ("thing", 2, "thing", 3, "Zigbee")
    wheres = _rows(d, kind="where")
    assert sorted(w["a_id"] for w in wheres) == [1, 2] and all(w["main"] == 1 and w["b_id"] == 1 for w in wheres)


def test_move_runs_once(tmp_path):
    d = _v9(tmp_path)
    d.migrate()
    d.migrate()
    assert len(_rows(d)) == 10 and len(d.all("SELECT * FROM meetings")) == 1


def test_backup_is_made_before_the_move(tmp_path):
    d = _v9(tmp_path)
    d.migrate()
    copy = tmp_path / "stimworld.db.before-connections"
    assert copy.exists()
    with sqlite3.connect(copy) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 9
        assert con.execute("SELECT COUNT(*) FROM links").fetchone()[0] == 5


def test_a_new_database_needs_no_backup(tmp_path):
    Database(tmp_path / "stimworld.db").migrate()
    assert not (tmp_path / "stimworld.db.before-connections").exists()


def test_move_stops_if_counts_differ(tmp_path, monkeypatch):
    d = _v9(tmp_path)
    monkeypatch.setattr(dbmod, "_MOVE_WHERES", "SELECT 'where', 'task', 0, 'thing', 0, 1, '' WHERE 0")  # as if the places didn't come across
    with pytest.raises(RuntimeError, match="didn't move cleanly"):
        d.migrate()
    assert d.schema_version() == 9
    assert d.one("SELECT COUNT(*) AS n FROM links")["n"] == 5
    assert d.one("SELECT name FROM sqlite_master WHERE name = 'connections'") is None


def test_duplicate_old_rows_move_as_one(tmp_path):
    d = _v9(tmp_path)
    d.run("INSERT INTO links (kind, item_id, target_id, auto_waiting, origin, created_at) VALUES ('linked', 1, 5, 0, NULL, ?)",
          (NOW,))
    d.run("INSERT INTO links (kind, item_id, event_key, event_title, event_start, event_all_day, lead_days, created_at) "
          "VALUES ('leads_to', 6, 'calendar.pops:abc:2027-01-14', 'Dentist', '2027-01-14T10:30:00+11:00', 0, 2, ?)", (NOW,))
    assert d.migrate() >= 10
    assert len(_rows(d)) == 10 and len(d.all("SELECT * FROM meetings")) == 1
