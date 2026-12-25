"""Settings: every card saves what you change, and the step-by-step windows get you connected.

Home Assistant's phones and calendars, and Asana, are stood in for here: the page asks, and these answer."""
import json
import re

from conftest import api, eventually, settle
from playwright.sync_api import Page, expect

COVERS = {"Settings", "SettingsCard", "AsanaCard", "AsanaSetup", "AsanaChoices", "GmailSetup", "CalendarsCard", "EmailCard", "HomeWorkCard", "NotificationsCard", "PomodoroCard", "StreamsCard", "AppearanceCard", "ConnectionsCard", "SetupCard", "MoreCard", "OutlookOptions", "FieldRules", "RuleValues"}  # what this file checks, for affected.py

PHONE = "notify.mobile_app_pixel"
OPTIONS = {
    "todo": [{"entity_id": "todo.shopping", "name": "Shopping"}], "notify": [PHONE], "zones": ["Office"],
    "person": [{"entity_id": "person.sam", "name": "Sam"}], "calendar": [{"entity_id": "calendar.family", "name": "Family"}],
}


def rule(field, **more):
    return {"field": field, "on": True, "sort": "none", "at_least": None, "at_most": None, "bring": [], "leave": [], "markers": {}, **more}


CONFIG = {"enabled": False, "all_open": False, "rules": [], "modified_days": 7, "due_days": 7, "tag": "stimworld", "cap": 150, "workspace": None,
          "high_at": None, "critical_at": None, "default_stream": "projects", "project_streams": {}, "show_fields": [], "notes_fields": None, "description": False}
FIELDS = [
    {"name": "Score", "type": "number", "used": 12, "can_decide": True, "min": 1, "max": 90, "values": []},
    {"name": "Stage", "type": "enum", "used": 20, "can_decide": True, "min": None, "max": None,
     "values": [{"name": "Doing", "count": 5, "in": 5}, {"name": "Someday", "count": 9, "in": 0}]},
    {"name": "Next steps", "type": "text", "used": 3, "can_decide": False, "min": None, "max": None, "values": []},
]


def asana_answers(page: Page, status: dict, config: dict) -> list[dict]:
    """Asana, connected or not. Gives back the drafts the page asks about, as they come."""
    drafts, now = [], dict(status)

    def state(route):
        res = route.fetch()
        if "application/json" not in res.headers.get("content-type", ""):
            return route.fulfill(response=res)
        body = res.json()
        if isinstance(body, dict) and "asana_status" in body:
            body["asana_status"] = now
        return route.fulfill(response=res, json=body)

    def preview(route):
        draft = json.loads(route.request.post_data or "{}")
        drafts.append(draft)
        cfg = {**CONFIG, **config, **draft}
        route.fulfill(json={
            "config": cfg, "suggest": {"rules": [rule("Score", sort="high", at_least=60)]}, "open": 40, "in_slice": 9, "bringing": 40 if cfg["all_open"] else 9,
            "over_cap": 0, "subtasks_inside": 2, "by_reason": {"recent": 4}, "projects": [{"gid": "77", "name": "Launch", "count": 3, "open": 6}],
            "fields": FIELDS, "sample": [{"title": "Fix the login", "project": "Launch", "modified": None, "fields": [["Score", "80"]], "why": []}]})

    def token(route):
        if json.loads(route.request.post_data)["token"] != "right":
            return route.fulfill(status=400, json={"detail": "Asana says that token isn't right"})
        now.update(configured=True, ok=True, user="Sam", cached=40)
        res = page.request.get(f"{page.url.split('#')[0]}api/state").json()
        return route.fulfill(json={**res, "asana_status": now, "asana_me": {"name": "Sam", "workspaces": ["Home"]}})

    page.route("**/api/**", state)
    page.route("**/api/asana/preview", preview)
    page.route("**/api/asana/token", token)
    return drafts


def open_settings(page: Page, server: dict, *cards: str) -> None:
    page.route("**/api/ha/options", lambda route: route.fulfill(json=OPTIONS))
    page.goto(f"{server['base']}#/settings")
    settle(page)
    for name in cards:
        page.locator(f"#card-{name}").get_by_role("button").first.click()


def saved(server: dict) -> dict:
    return api(server["base"], "GET", "state")["settings"]


def fill(card, label: str, text: str) -> None:
    field = card.get_by_label(label, exact=True)
    field.fill(text)
    field.press("Enter")


def test_home_work_pomodoro_and_looks(server, page_at):
    page = page_at("desktop")
    open_settings(page, server, "home-work", "pomodoro", "appearance")
    card = page.locator("#card-home-work")
    fill(card, "Work starts", "08:15")
    card.get_by_role("button", name="Sat", exact=True).click()
    card.get_by_label("Working from home shows").select_option("work")
    card.get_by_label("Where you are comes from").select_option("person.sam")
    eventually(lambda: (lambda s: s["work_start"] == "08:15" and 5 in s["working_days"] and s["wfh_context"] == "work"
                        and s["presence_entity"] == "person.sam")(saved(server)), what="Home and Work to save")
    card.get_by_role("button", name="Sat", exact=True).click()
    eventually(lambda: 5 not in saved(server)["working_days"], what="Saturday off again")

    card = page.locator("#card-pomodoro")
    fill(card, "Focus (minutes)", "30")
    eventually(lambda: saved(server)["pomodoro"]["focus"] == 30, what="the focus length")
    before = saved(server)["pomodoro"]["auto_start_breaks"]
    card.get_by_role("switch", name="Start breaks by themselves").click(force=True)
    eventually(lambda: saved(server)["pomodoro"]["auto_start_breaks"] != before, what="the switch")

    page.locator("#card-appearance button", has_text="Dark").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    # folded away, a card says how it's set
    page.locator("#card-pomodoro").get_by_role("button").first.click()
    expect(page.locator("#card-pomodoro")).to_contain_text("30 min focus")
    assert page.errors == []


def test_phones_and_calendars(server, page_at):
    page = page_at("phone")
    open_settings(page, server, "notifications", "calendars")
    page.locator("#card-notifications").get_by_role("button", name="pixel").click()
    eventually(lambda: saved(server)["notify_targets"] == [PHONE], what="the phone")
    expect(page.locator("#card-connections")).to_contain_text("Sending to Pixel")
    page.locator("#card-calendars button", has_text="Home").last.click()
    eventually(lambda: saved(server)["calendars"].get("calendar.family") == "home", what="the calendar")
    page.locator("#card-notifications").get_by_role("button", name="pixel").click()
    page.locator("#card-calendars button", has_text="Off").last.click()
    eventually(lambda: saved(server)["notify_targets"] == [] and saved(server)["calendars"].get("calendar.family") == "off", what="both off again")
    assert page.errors == []


def test_streams(server, page_at):
    named = lambda name: next((s for s in api(server["base"], "GET", "state")["streams"] if s["name"] == name), None)
    page = page_at("desktop")
    open_settings(page, server, "streams")
    card = page.locator("#card-streams")
    fill(card, "New stream", "Garden")
    eventually(lambda: named("Garden"), what="the new stream")
    card.get_by_label("New stream").blur()
    fields = card.get_by_label("Name", exact=True)
    at = eventually(lambda: next((n for n in range(fields.count()) if fields.nth(n).input_value() == "Garden"), None), what="its row")
    # what's being typed stays while something else changes
    fields.nth(at).fill("Front gar")
    api(server["base"], "POST", "items", {"title": "Something else", "context": "home"})
    page.wait_for_timeout(600)
    expect(fields.nth(at)).to_have_value("Front gar")
    fields.nth(at).fill("Front garden")
    fields.nth(at).blur()
    eventually(lambda: named("Front garden"), what="the new name")
    card.get_by_role("button", name="Move Front garden up").click()
    expect(fields.nth(at - 1)).to_have_value("Front garden")
    card.get_by_label("To-do list").nth(at - 1).select_option("todo.shopping")
    eventually(lambda: named("Front garden")["todo_entity"] == "todo.shopping", what="its list")
    card.get_by_role("button", name="Archive Front garden").click()
    eventually(lambda: named("Front garden")["archived"], what="it to be archived")
    card.get_by_role("button", name="Restore").click()
    eventually(lambda: not named("Front garden")["archived"], what="it to be back")
    card.get_by_role("button", name="Archive Front garden").click()
    assert page.errors == []


def test_more(server, page_at):
    task = api(server["base"], "POST", "items", {"title": "Old idea", "context": "home"})["item"]
    api(server["base"], "POST", f"items/{task['id']}/archive")
    page = page_at("desktop")
    open_settings(page, server, "more")
    card = page.locator("#card-more")
    card.get_by_role("button", name="Recent activity").click()
    expect(card).to_contain_text("Archived: Old idea")
    card.get_by_role("button", name="Archived tasks").click()
    expect(card).to_contain_text("Old idea")
    card.get_by_role("button", name="Restore").first.click()
    eventually(lambda: any(i["title"] == "Old idea" and i["status"] == "open" for i in api(server["base"], "GET", "state")["items"]), what="the task back")
    assert page.errors == []


def test_connecting_gmail(server, page_at):
    page = page_at("desktop")
    page.add_init_script("navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'))")
    open_settings(page, server)
    page.locator("#card-connections li", has_text="Gmail").get_by_role("button", name="Set up").click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="Copy script").click()
    expect(dlg.get_by_label("Gmail script")).to_have_value(re.compile("function "))  # copying is blocked, so it shows
    dlg.get_by_role("button", name="I've copied it").click()
    expect(dlg).to_contain_text("Untitled project")
    dlg.get_by_role("button", name="Back").click()
    dlg.get_by_role("button", name="I've copied it").click()
    dlg.get_by_role("button", name="Done, it's saved").click()
    dlg.get_by_role("button", name="It's deployed").click()
    dlg.get_by_label("Web app URL").fill("https://example.com/not-a-script")
    dlg.get_by_role("button", name="Connect", exact=True).click()
    expect(dlg.locator("p", has_text=re.compile("script|address|URL", re.I)).last).to_be_visible()
    page.keyboard.press("Escape")
    expect(dlg).to_have_count(0)


def test_connecting_asana(server, page_at):
    page = page_at("desktop")
    asana_answers(page, {"configured": False, "enabled": False}, {})
    open_settings(page, server)
    page.locator("#card-connections li", has_text="Asana").get_by_role("button", name="Set up").click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="I've copied it").click()
    expect(dlg.get_by_role("button", name="Connect", exact=True)).to_be_disabled()
    dlg.get_by_label("Personal access token").fill("wrong")
    dlg.get_by_role("button", name="Connect", exact=True).click()
    expect(dlg).to_contain_text("that token isn't right")
    dlg.get_by_label("Personal access token").fill("right")
    dlg.get_by_role("button", name="Connect", exact=True).click()
    expect(dlg).to_contain_text("Hi Sam. Stimworld has read 40 open tasks")
    expect(dlg).to_contain_text("Suggested from your own tasks")
    expect(dlg.get_by_label("Always bring in at least")).to_have_value("60")
    dlg.get_by_label("Add a field").select_option("Stage")
    expect(dlg.get_by_role("button", name="Remove Stage")).to_be_visible()
    dlg.get_by_role("button", name="Next").click()
    dlg.locator("button", has_text="All my open tasks").click()
    expect(dlg).to_contain_text("40 of 40 open tasks would come in")
    dlg.get_by_role("button", name="Next").click()
    expect(dlg).to_contain_text("40 tasks will come in")
    dlg.get_by_role("button", name="Bring them in").click()
    expect(dlg).to_have_count(0)
    eventually(lambda: (lambda a: a["enabled"] and a["all_open"] and [r["field"] for r in a["rules"]] == ["Score", "Stage"])(saved(server)["asana"]), what="Asana's settings")
    api(server["base"], "PATCH", "settings", {"asana": {"enabled": False, "all_open": False, "rules": []}})
    page.unroute_all(behavior="ignoreErrors")


def test_asana_says_when_it_stopped_reading_early(server, page_at):
    page = page_at("desktop")
    asana_answers(page, {"configured": True, "enabled": True, "ok": True, "user": "Sam", "cached": 12000, "last_sync": None, "cut_short": 12000},
                  {"enabled": True, "rules": [rule("Score", sort="high")]})
    open_settings(page, server, "asana")
    card = page.locator("#card-asana")
    expect(card).to_contain_text("Stimworld stopped reading after 12,000")
    assert page.errors == []
    page.unroute_all(behavior="ignoreErrors")


def test_fine_tuning_asana(server, page_at):
    page = page_at("desktop")
    drafts = asana_answers(page, {"configured": True, "enabled": True, "ok": True, "user": "Sam", "cached": 40, "last_sync": None},
                           {"enabled": True, "rules": [rule("Score", sort="high"), rule("Stage")]})
    open_settings(page, server, "asana")
    card = page.locator("#card-asana")
    expect(card).to_contain_text("9 of 40 open tasks would come in")
    expect(card.get_by_role("button", name="Save", exact=True)).to_be_disabled()
    card.get_by_role("button", name="Choose values").click()
    card.locator("tr", has_text="Someday").locator("button", has_text="Never").click()
    expect(card).to_contain_text("Never: Someday")
    card.locator("tr", has_text="Doing").locator("select").select_option("in_progress")
    expect(card).to_contain_text("Markers: 1")
    page.wait_for_timeout(600)  # it counts again a moment after the last change
    eventually(lambda: drafts and drafts[-1].get("rules", [{}, {}])[1].get("markers") == {"Doing": "in_progress"}, what="the preview to be asked for")
    card.get_by_role("button", name="Move Stage up").click()
    expect(card.locator("ol li").first).to_contain_text("Stage")
    fill(card, "Due in the next (days)", "14")
    card.get_by_label("Launch (3 coming in)").select_option("projects")
    expect(card).to_contain_text("Not saved yet")
    page.wait_for_timeout(500)
    card.get_by_role("button", name="Save", exact=True).click()
    expect(card).not_to_contain_text("Not saved yet")
    eventually(lambda: (lambda a: a.get("due_days") == 14 and a.get("project_streams") == {"77": "projects"} and a["rules"][0]["field"] == "Stage"
                        and a["rules"][0]["leave"] == ["Someday"])(saved(server)["asana"]), what="Asana's settings")
    expect(card).not_to_contain_text("Not saved yet")
    api(server["base"], "PATCH", "settings", {"asana": {"enabled": False, "project_streams": {}, "rules": []}})
    assert page.errors == []
    page.unroute_all(behavior="ignoreErrors")
