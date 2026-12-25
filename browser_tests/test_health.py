"""Health once Stimworld has the log: changes made on the page are saved."""

import subprocess
import sys

import pytest

from conftest import APP_DIR, eventually, settle, start_server

COVERS = {"Health", "DoseList", "MedicineCard", "MedicineSheet", "CheckinCard", "RefillDialog", "NightDialog", "RecordDialog", "state/health"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def owned(tmp_path_factory, stand_in_ha):
    """A Stimworld of its own that has taken over: a health log, and the owner file saying so."""
    data = tmp_path_factory.mktemp("health")
    # the server tests' made-up health log, made in its own process (it runs its own event loop)
    subprocess.run([sys.executable, "-c", f"from pathlib import Path; from tests.test_health_view import wellbeing; wellbeing(Path({str(data)!r}))"],
                   cwd=APP_DIR, check=True)
    (data / "health-owner.json").write_text('{"owner": "stimworld", "since": "2026-12-25T01:00:00+00:00"}')
    server, proc = start_server(APP_DIR, data, stand_in_ha)
    yield server
    proc.terminate()


def test_logging_a_medicine_from_its_card(owned, page_at):
    page = page_at("desktop")
    page.goto(owned["base"] + "#/health")
    settle(page)
    page.get_by_role("radio", name="Medicines").click()
    logged = "S.health.history.flatMap(d => d.entries).filter(e => e.name === 'Morning tablet').length"
    before = page.evaluate(logged)
    page.get_by_role("button", name="Log a dose").first.click()
    page.get_by_text("Logged Morning tablet").wait_for()
    eventually(lambda: page.evaluate(logged) == before + 1, what="the dose to be in the history")


def test_answering_the_check_in(owned, page_at):
    page = page_at("phone")
    page.goto(owned["base"] + "#/health")
    settle(page)
    page.get_by_role("button", name="Great", exact=True).first.click()
    eventually(lambda: page.evaluate("S.health.checkin.questions[0].chosen[0]") == "Great", what="the answer to be saved")
