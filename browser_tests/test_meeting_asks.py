"""When a meeting a task waits on has ended, Today asks whether the task can go ahead."""
import sqlite3
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect

from conftest import api, check_page, eventually, settle

COVERS = {"MeetingAsks", "Today"}  # what this file checks, for affected.py


def test_today_asks_and_ready_lets_it_go_ahead(server, page_at):
    base = server["base"]
    task = api(base, "POST", "items", {"title": "Order the tiles", "context": "home"})["item"]
    met = api(base, "POST", "meetings", {"title": "Tiler quote visit"})["meeting"]
    api(base, "POST", "connections", {"kind": "dependency", "a": {"kind": "task", "id": task["id"]},
                                      "b": {"kind": "meeting", "id": met["id"]}})
    now = datetime.now(timezone.utc)
    with sqlite3.connect(server["db"]) as con:  # the wait began before the visit, and the visit has just ended
        con.execute("UPDATE meetings SET start = ?, end = ? WHERE id = ?",
                    ((now - timedelta(hours=1)).isoformat(), (now - timedelta(minutes=1)).isoformat(), met["id"]))
        con.execute("UPDATE connections SET created_at = ? WHERE b_kind = 'meeting' AND b_id = ?",
                    ((now - timedelta(hours=2)).isoformat(), met["id"]))
    eventually(lambda: any(a["meeting_title"] == "Tiler quote visit" for a in api(base, "GET", "state")["meeting_asks"]),
               timeout=15, what="the question to be asked")
    page = page_at("phone")
    page.goto(f"{base}#/today")
    settle(page)
    card = page.get_by_role("region", name="Meetings that have ended")
    expect(card).to_contain_text("Tiler quote visit has ended. Can Order the tiles go ahead?")
    check_page(page, "meeting-asks", width=True)
    card.get_by_role("button", name="Ready").click()
    expect(card).to_have_count(0)
    item = next(i for i in api(base, "GET", "state")["items"] if i["id"] == task["id"])
    assert not item["waiting"]
