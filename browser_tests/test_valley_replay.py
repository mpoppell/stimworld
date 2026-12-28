"""The week replayed in the valley: the Replay button, the bar, the end card, and planning a task that carried over."""
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import api, eventually
from test_actions import add, item_now, today
from test_valley_actions import open_valley

COVERS = {"valley/", "ReplayBar", "ReplayCard", "HomeWorkCard", "settings"}


@pytest.mark.parametrize("width", ["desktop", "phone"])
def test_replay_a_week_and_plan_what_carried_over(server, page_at, width):
    now = date.fromisoformat(today(server))
    done = add(server, f"Sweep the deck ({width})")
    api(server["base"], "POST", f"items/{done['id']}/complete")
    stuck = add(server, f"Quote the gate ({width})", planned_day=(now - timedelta(days=7)).isoformat())
    page = page_at(width)
    open_valley(page, server)
    page.click("#replayBtn")
    bar = page.locator("#replayBar")
    expect(bar).to_contain_text("This week")
    expect(bar.get_by_role("button", name="Pause")).to_be_visible()
    bar.get_by_role("button", name="4×").click()
    expect(bar.get_by_role("button", name="4×")).to_have_attribute("aria-pressed", "true")
    line = bar.get_by_label("When in the week")
    line.focus()
    line.press("End")
    card = page.locator("#replayCard")
    expect(card).to_contain_text("This week so far")
    expect(card).to_contain_text("done")

    bar.get_by_role("button", name="The week before").click()
    expect(bar).to_contain_text("Week of")
    line.focus()
    line.press("End")
    row = card.locator("li", has_text=stuck["title"])
    row.get_by_role("button", name="This week").click()  # the week after last week is this week
    expect(row).to_contain_text("Planned for the week of")
    monday = (now - timedelta(days=now.weekday())).isoformat()
    eventually(lambda: item_now(server, stuck["id"])["planned_week"] == monday and item_now(server, stuck["id"])["planned_day"] is None,
               what="the task planned for this week, the week after the one replayed")

    bar.get_by_role("button", name="Close").click()
    expect(bar).to_have_count(0)
    expect(page.locator("#replayBtn")).to_be_visible()
    assert page.errors == []


def test_capacity_in_settings(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/settings")
    page.get_by_text("Home and Work").first.click()
    box = page.get_by_label("Hours you can work on Fri")
    box.fill("6")
    box.press("Enter")
    eventually(lambda: api(server["base"], "GET", "state")["settings"]["capacity_hours"][4] == 6, what="capacity saved")
    expect(page.get_by_text("36.4h a week")).to_be_visible()
    assert page.errors == []
