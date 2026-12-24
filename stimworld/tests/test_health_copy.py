"""Copying your Wellbeing data into Stimworld's own health database, until Wellbeing is switched off."""

import json
import sqlite3

import pytest

from app.health.copy import HealthCopy
from app.work import ValidationError

from .conftest import run

SCHEMA = ["CREATE TABLE users (id TEXT PRIMARY KEY, display_name TEXT)",
          "CREATE TABLE trackers (id INTEGER PRIMARY KEY, user_id TEXT REFERENCES users(id), name TEXT)",
          "CREATE INDEX trackers_by_user ON trackers (user_id)"]


def export(n_trackers=2):
    return {"user_version": 20, "schema": SCHEMA, "tables": {
        "users": [{"id": "u-pops", "display_name": "Pops"}],
        "trackers": [{"id": i, "user_id": "u-pops", "name": f"Pill {i}"} for i in range(1, n_trackers + 1)]}}


@pytest.fixture
def wellbeing(tmp_path):
    folder = tmp_path / "ha" / "custom_components" / "wellbeing_tracker"
    folder.mkdir(parents=True)
    (folder / "addon.json").write_text(json.dumps({"url": "http://wellbeing:8099", "token": "secret-key"}))
    asked = []

    async def fetch(url, token, user_id):
        asked.append((url, token, user_id))
        return export(len(asked) + 1)

    return {"ha": tmp_path / "ha", "asked": asked, "fetch": fetch}


def copier(tmp_path, wellbeing, clock):
    return HealthCopy(tmp_path / "data", wellbeing["ha"], clock, fetch=wellbeing["fetch"])


def test_your_rows_land_in_the_health_database_in_wellbeings_layout(tmp_path, wellbeing, clock):
    out = run(copier(tmp_path, wellbeing, clock).copy("u-pops"))
    assert wellbeing["asked"] == [("http://wellbeing:8099", "secret-key", "u-pops")]
    assert out["counts"] == {"trackers": 2, "users": 1} and out["at"]
    conn = sqlite3.connect(tmp_path / "data" / "health.db")
    assert [r[0] for r in conn.execute("SELECT name FROM trackers ORDER BY id")] == ["Pill 1", "Pill 2"]
    assert conn.execute("PRAGMA user_version").fetchone()[0] == 20
    assert conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'trackers_by_user'").fetchone()


def test_copying_again_replaces_the_copy_and_keeps_the_last_one(tmp_path, wellbeing, clock):
    c = copier(tmp_path, wellbeing, clock)
    run(c.copy("u-pops"))
    run(c.copy("u-pops"))
    now = sqlite3.connect(tmp_path / "data" / "health.db")
    before = sqlite3.connect(tmp_path / "data" / "health.db.before-copy")
    assert now.execute("SELECT COUNT(*) FROM trackers").fetchone()[0] == 3
    assert before.execute("SELECT COUNT(*) FROM trackers").fetchone()[0] == 2
    assert c.status()["counts"]["trackers"] == 3


def test_without_wellbeing_it_says_so_and_changes_nothing(tmp_path, clock):
    c = HealthCopy(tmp_path / "data", tmp_path / "nowhere", clock, fetch=None)
    with pytest.raises(ValidationError, match="Wellbeing"):
        run(c.copy("u-pops"))
    assert not (tmp_path / "data" / "health.db").exists()
    assert c.status() is None


def test_a_broken_export_leaves_the_last_copy_alone(tmp_path, wellbeing, clock):
    c = copier(tmp_path, wellbeing, clock)
    run(c.copy("u-pops"))

    async def broken(url, token, user_id):
        return {"user_version": 20, "schema": SCHEMA, "tables": {"trackers": [{"id": 1, "nope": 1}]}}

    c.fetch = broken
    with pytest.raises(Exception):
        run(c.copy("u-pops"))
    assert sqlite3.connect(tmp_path / "data" / "health.db").execute("SELECT COUNT(*) FROM trackers").fetchone()[0] == 2


def test_only_plain_table_and_column_names_are_written(tmp_path, wellbeing, clock):
    c = copier(tmp_path, wellbeing, clock)

    async def odd(url, token, user_id):
        return {"user_version": 20, "schema": SCHEMA, "tables": {"trackers; DROP TABLE users": [{"id": 1}]}}

    c.fetch = odd
    with pytest.raises(ValidationError):
        run(c.copy("u-pops"))


def test_keeping_fresh_copies_again_for_the_person_in_the_copy(tmp_path, wellbeing, clock):
    c = copier(tmp_path, wellbeing, clock)
    assert run(c.refresh()) is False  # nothing copied yet, so nothing to keep fresh
    run(c.copy("u-pops"))
    assert run(c.refresh()) is True
    assert wellbeing["asked"][-1][2] == "u-pops" and c.status()["counts"]["trackers"] == 3


def test_keeping_fresh_leaves_the_copy_when_wellbeing_is_away(tmp_path, wellbeing, clock):
    c = copier(tmp_path, wellbeing, clock)
    run(c.copy("u-pops"))

    async def away(*_):
        raise OSError("Wellbeing is off")
    c.fetch = away
    assert run(c.refresh()) is False
    assert c.status()["counts"]["trackers"] == 2
