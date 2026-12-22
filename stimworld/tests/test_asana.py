"""Asana against a pretend Asana API (httpx MockTransport): ~400 tasks with custom fields,
projects, subtasks and tags."""

import json
import random
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from app.asana import AsanaClient
from app.main import create_app
from app.work import ValidationError

from .conftest import make_settings, run

NOW = datetime(2026, 12, 6, 23, 0, tzinfo=timezone.utc)  # 10:00 Monday in Melbourne
STATUSES = ["Backlog", "Next", "In progress", "Blocked", "In review", "On hold"]
PROJECTS = [("p1", "Website rebuild"), ("p2", "BAU"), ("p3", "Design system"), ("p4", "Analytics")]


def make_task(gid, name, status="Backlog", score=10, project=0, modified_days=40, due=None, completed=False,
              parent=None, tags=(), effort=None):
    fields = [
        {"gid": "f1", "name": "Priority score", "resource_subtype": "number", "number_value": score,
         "display_value": str(score) if score is not None else None, "enum_value": None},
        {"gid": "f2", "name": "Status", "resource_subtype": "enum", "number_value": None, "display_value": status,
         "enum_value": {"gid": f"e{STATUSES.index(status)}", "name": status} if status else None},
        {"gid": "f3", "name": "Effort", "resource_subtype": "enum", "number_value": None, "display_value": effort,
         "enum_value": {"gid": "x", "name": effort} if effort else None},
    ]
    pid, pname = PROJECTS[project]
    return {
        "gid": gid, "name": name, "permalink_url": f"https://app.asana.com/0/{pid}/{gid}", "completed": completed,
        "completed_at": None, "due_on": due, "due_at": None,
        "modified_at": (NOW - timedelta(days=modified_days)).isoformat().replace("+00:00", "Z"),
        "created_at": "2026-01-01T00:00:00Z", "parent": parent, "num_subtasks": 0,
        "memberships": [{"project": {"gid": pid, "name": pname}}] if parent is None else [],
        "custom_fields": fields, "tags": [{"name": t} for t in tags],
    }


class FakeAsana:
    def __init__(self):
        rnd = random.Random(7)
        self.tasks = {}
        for i in range(400):  # the long tail: old backlog, low scores
            t = make_task(f"t{i}", f"Backlog item {i}", status=rnd.choice(["Backlog", "On hold", "Next"]),
                          score=rnd.randint(0, 40), project=rnd.randint(0, 3), modified_days=rnd.randint(30, 400))
            self.tasks[t["gid"]] = t
        self.add(make_task("a1", "Fix checkout bug", "In progress", 95, 0, 1, effort="M"))
        self.add(make_task("a2", "Plan Q1 roadmap", "Next", 80, 0, 20, due="2026-12-10"))
        self.add(make_task("a3", "Vendor contract", "Blocked", 70, 1, 3))
        self.add(make_task("a4", "Old idea", "Backlog", 90, 2, 200))
        self.add(make_task("a5", "Accessibility audit", "In review", 60, 2, 2))
        self.add(make_task("a6", "Tagged thing", "On hold", 5, 3, 100, tags=["Stimworld"]))
        self.add(make_task("s1", "Write test plan", "In progress", 50, 0, 1, parent={"gid": "a1", "name": "Fix checkout bug"}))
        self.add(make_task("s2", "Deploy fix", "Next", 40, 0, 1, parent={"gid": "a1", "name": "Fix checkout bug"}))
        self.add(make_task("s3", "Review copy", "Next", 85, 0, 1, parent={"gid": "zz", "name": "Someone else's launch"}))
        self.calls = []

    def add(self, t):
        self.tasks[t["gid"]] = t

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.calls.append((request.method, request.url.path, dict(request.url.params)))
        if request.headers.get("Authorization") != "Bearer good-token":
            return httpx.Response(401, json={"errors": [{"message": "Not Authorized"}]})
        path = request.url.path.replace("/api/1.0", "")
        if path == "/users/me":
            return httpx.Response(200, json={"data": {"gid": "u1", "name": "Matthew Poppell",
                                                      "workspaces": [{"gid": "w1", "name": "Acme"}]}})
        if path == "/tasks" and request.method == "GET":
            p = request.url.params
            if getattr(self, "no_dependencies", False) and "dependen" in p.get("opt_fields", ""):
                return httpx.Response(400, json={"errors": [{"message": "dependencies: Not available"}]})
            since = datetime.fromisoformat(p["completed_since"].replace("Z", "+00:00")) if p["completed_since"] != "now" else None
            mod = datetime.fromisoformat(p["modified_since"].replace("Z", "+00:00")) if p.get("modified_since") else None
            rows = [t for t in self.tasks.values()
                    if (not t["completed"] or since is not None)
                    and (mod is None or datetime.fromisoformat(t["modified_at"].replace("Z", "+00:00")) >= mod)]
            start = int(p.get("offset") or 0)
            limit = int(p["limit"])
            page = rows[start:start + limit]
            nxt = {"offset": str(start + limit)} if start + limit < len(rows) else None
            return httpx.Response(200, json={"data": page, "next_page": nxt})
        parts = path.split("/")
        stamp = NOW.isoformat().replace("+00:00", "Z")
        if len(parts) == 3 and parts[1] == "tasks" and request.method == "GET":
            t = self.tasks.get(parts[2]) or getattr(self, "others", {}).get(parts[2])
            if t is None:
                return httpx.Response(404, json={"errors": [{"message": "Unknown object"}]})
            self.reads = getattr(self, "reads", []) + [parts[2]]
            return httpx.Response(200, json={"data": t})
        if len(parts) == 3 and parts[1] == "tasks" and request.method == "PUT":
            gid = parts[2]
            body = json.loads(request.content)["data"]
            t = self.tasks[gid]
            if "completed" in body:
                t["completed"] = body["completed"]
            if "notes" in body:
                t["notes"] = body["notes"]
            if "name" in body:
                t["name"] = body["name"]
            for fgid, text in (body.get("custom_fields") or {}).items():
                f = next(f for f in t["custom_fields"] if f["gid"] == fgid)
                f["display_value"] = text
            t["modified_at"] = stamp
            return httpx.Response(200, json={"data": t})
        if len(parts) == 4 and parts[1] == "tasks" and request.method == "POST":
            gid, verb = parts[2], parts[3]
            body = json.loads(request.content)["data"]
            t = self.tasks[gid]
            t["modified_at"] = stamp
            if verb in ("addDependencies", "removeDependencies"):
                for on in body["dependencies"]:
                    other = self.tasks[on]
                    deps = [d for d in t.get("dependencies") or [] if d["gid"] != on]
                    back = [d for d in other.get("dependents") or [] if d["gid"] != gid]
                    if verb == "addDependencies":
                        deps.append({"gid": on, "name": other["name"], "completed": other["completed"]})
                        back.append({"gid": gid, "name": t["name"], "completed": t["completed"]})
                    t["dependencies"], other["dependents"] = deps, back
                    other["modified_at"] = stamp
                return httpx.Response(200, json={"data": {}})
            if verb == "setParent":
                par = body["parent"]
                t["parent"] = {"gid": par, "name": self.tasks[par]["name"]} if par else None
                return httpx.Response(200, json={"data": t})
            if verb == "subtasks":
                new = make_task(f"n{len(self.tasks)}", body["name"], "Next", None, 0, 0, due=body.get("due_on"),
                                parent={"gid": gid, "name": t["name"]})
                new["notes"] = body.get("notes", "")
                self.add(new)
                self.created = getattr(self, "created", []) + [body]
                return httpx.Response(201, json={"data": new})
        return httpx.Response(404, json={})


def rules(at_least=75):
    return [{"field": "Priority score", "sort": "high", "at_least": at_least},
            {"field": "Status", "bring": ["In progress", "Blocked", "In review"], "leave": ["On hold"],
             "markers": {"In progress": "in_progress", "Blocked": "waiting"}}]


SLICE = {"rules": rules(), "modified_days": 7, "due_days": 14,
         "high_at": 80, "critical_at": 95, "project_streams": {"p2": "support-bau", "p3": "design"},
         "show_fields": ["Effort"]}


@pytest.fixture
def fake():
    return FakeAsana()


@pytest.fixture
def eng(tmp_path, clock, ha, fake):
    client = AsanaClient("good-token", transport=httpx.MockTransport(fake.handler))
    return create_app(make_settings(tmp_path), clock=clock, ha=ha, asana=client).state.engine


def asana_items(engine, status="open"):
    return [i for i in engine.work.items_for_state({}, {}) if i["source"] == "asana" and i["status"] == status]


def test_nothing_comes_in_until_turned_on(eng, fake):
    run(eng.asana.refresh())
    assert eng.asana.status()["cached"] == 409 and eng.asana.status()["user"] == "Matthew Poppell"
    assert asana_items(eng) == []
    # pagination: 409 tasks in pages of 100
    assert sum(1 for c in fake.calls if c[1].endswith("/tasks")) == 5


def test_preview_counts_and_fields(eng, fake):
    run(eng.asana.refresh())
    p = eng.asana.preview(SLICE)
    titles = [x["title"] for x in p["sample"]]
    # Old idea (score 90, Backlog) is in by priority; Tagged thing is On hold, which is excluded
    assert titles[:5] == ["Fix checkout bug", "Old idea", "Someone else's launch › Review copy", "Plan Q1 roadmap",
                          "Vendor contract"]
    assert "Tagged thing" not in titles and not any(t.startswith("Backlog item") for t in titles)
    assert p["bringing"] == 6 and p["subtasks_inside"] == 2
    fields = {f["name"]: f for f in p["fields"]}
    assert fields["Priority score"]["type"] == "number" and fields["Priority score"]["max"] == 95
    assert {v["name"] for v in fields["Status"]["values"]} >= {"Backlog", "In progress", "On hold"}
    # nothing saved by a preview
    assert eng.asana.config()["rules"] == []


def test_turning_on_brings_in_the_slice_with_mapping(eng, fake):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    items = {i["title"]: i for i in asana_items(eng)}
    assert set(items) == {"Fix checkout bug", "Old idea", "Someone else's launch › Review copy", "Plan Q1 roadmap",
                          "Vendor contract", "Accessibility audit", "Write test plan", "Deploy fix"}
    fix = items["Fix checkout bug"]
    assert fix["importance"] == "critical" and fix["in_progress"] and fix["source_status"] == "In progress"
    # your subtasks come in as its subtasks, in its stream, just under it
    assert fix["subtask_progress"] == {"done": 0, "total": 2}
    assert [c["title"] for c in fix["connections"] if c["kind"] == "subtask"] == ["Write test plan", "Deploy fix"]
    assert items["Write test plan"]["streams"] == fix["streams"]
    # Asana's own fields wait for Sync to Asana; the title and Notes here stay in Stimworld
    assert [(x["app"], x["how"], x["fields"]) for x in fix["syncs"]] == [("Asana", "manual", ["title", "source_notes"])]
    assert fix["source_fields"] == {"Effort": "M"} and fix["link"].endswith("/a1")
    assert items["Vendor contract"]["waiting"]
    assert items["Vendor contract"]["streams"] == [eng.work.find_stream("support-bau")["id"]]
    assert items["Plan Q1 roadmap"]["importance"] == "high" and items["Plan Q1 roadmap"]["due"] == "2026-12-10"
    # default order: importance, then score, then most recently changed
    order = [i["title"] for i in asana_items(eng)]
    assert order[0] == "Fix checkout bug"
    assert "baseline" in [a["kind"] for a in eng.work.activity()]


def test_subtasks_of_subtasks_come_in_under_them(eng, fake):
    """Asana subtasks nest at any depth: a subtask of a subtask comes in under that subtask, even
    when the subtask would be in on its own, and one done lately comes in done, for the count."""
    under = {"gid": "s1", "name": "Write test plan"}
    fake.add(make_task("g1", "List edge cases", "In progress", 90, 0, 1, parent=under))
    fake.add(make_task("g2", "Draft outline", "Next", 40, 0, 1, completed=True, parent=under))
    fake.add(make_task("g3", "Ask QA", "Next", 30, 0, 1, parent={"gid": "g1", "name": "List edge cases"}))
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    assert eng.asana.preview()["subtasks_inside"] == 5
    eng.asana.apply()
    items = {i["title"]: i for i in asana_items(eng)}
    fix, plan = items["Fix checkout bug"], items["Write test plan"]
    assert {"List edge cases", "Ask QA"} <= set(items)  # not "Write test plan › …": they're inside it
    assert [c["title"] for c in plan["connections"] if c["kind"] == "subtask"] == ["List edge cases", "Draft outline"]
    assert [c["title"] for c in items["List edge cases"]["connections"] if c["kind"] == "subtask"] == ["Ask QA"]
    assert plan["subtask_progress"] == {"done": 1, "total": 2}
    assert fix["subtask_progress"] == {"done": 0, "total": 2}
    assert items["Ask QA"]["streams"] == fix["streams"]
    done = [i["title"] for i in asana_items(eng, status="done")]
    assert "Draft outline" in done


def test_cap(eng):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "rules": rules(at_least=0), "enabled": True, "cap": 25}})
    eng.asana.apply()
    assert len([i for i in asana_items(eng) if not any(c["kind"] == "parent" for c in i["connections"])]) == 25
    assert eng.asana.preview()["over_cap"] > 200  # everything open and not On hold


def test_complete_and_subtasks_go_back_to_asana(eng, fake):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    fix = next(i for i in asana_items(eng) if i["title"] == "Fix checkout bug")
    sub = next(i for i in asana_items(eng) if i["title"] == "Write test plan")
    eng.work.complete(sub["id"])
    run(eng.asana.push_soon())
    assert fake.tasks["s1"]["completed"]
    assert next(i for i in asana_items(eng) if i["title"] == "Fix checkout bug")["subtask_progress"] == {"done": 1, "total": 2}
    eng.work.complete(fix["id"])
    run(eng.asana.push_soon())
    assert fake.tasks["a1"]["completed"]
    run(eng.asana.refresh(full=True))
    assert eng.work.item(fix["id"])["status"] == "done"  # stays done, not "left"
    eng.work.reopen(fix["id"])
    run(eng.asana.push_soon())
    assert not fake.tasks["a1"]["completed"]


def test_changes_in_asana_flow_in(eng, fake):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    vendor = next(i for i in asana_items(eng) if i["title"] == "Vendor contract")
    # unblocked and moved to In progress, renamed
    t = fake.tasks["a3"]
    t["custom_fields"][1]["enum_value"] = {"gid": "e2", "name": "In progress"}
    t["custom_fields"][1]["display_value"] = "In progress"
    t["name"] = "Vendor contract renewal"
    t["modified_at"] = NOW.isoformat().replace("+00:00", "Z")
    run(eng.asana.refresh(full=False))
    v = eng.work.item(vendor["id"])
    assert v["title"] == "Vendor contract renewal" and v["in_progress"] and not v["waiting"]
    # completed in Asana
    fake.tasks["a5"]["completed"] = True
    fake.tasks["a5"]["modified_at"] = NOW.isoformat().replace("+00:00", "Z")
    run(eng.asana.refresh(full=True))
    audit = next(i for i in eng.work.items_for_state({}, {}) if i["title"] == "Accessibility audit")
    assert audit["status"] == "done" and audit["completed_by"] == "source"
    # put on hold: leaves the lists quietly
    t = fake.tasks["a2"]
    t["custom_fields"][1]["enum_value"] = {"gid": "e5", "name": "On hold"}
    t["custom_fields"][1]["display_value"] = "On hold"
    run(eng.asana.refresh(full=True))
    assert "Plan Q1 roadmap" not in [i["title"] for i in asana_items(eng)]


def test_your_edits_win_and_deleting_only_hides(eng, fake):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    plan = next(i for i in asana_items(eng) if i["title"] == "Plan Q1 roadmap")
    eng.work.update_item(plan["id"], {"title": "Q1 roadmap draft", "importance": "low"})
    fake.tasks["a2"]["custom_fields"][0]["number_value"] = 99
    run(eng.asana.refresh(full=True))
    p = eng.work.item(plan["id"])
    assert p["title"] == "Q1 roadmap draft" and p["importance"] == "low"
    eng.work.delete(plan["id"])
    run(eng.asana.refresh(full=True))
    assert "Q1 roadmap draft" not in [i["title"] for i in asana_items(eng)]
    assert not fake.tasks["a2"]["completed"] and not any(c[0] == "PUT" for c in fake.calls)


def test_turning_off_hides_and_bad_token_is_reported(eng, fake, tmp_path, clock, ha):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    eng.work.update_settings({"asana": {"enabled": False}})
    eng.asana.apply()
    assert asana_items(eng) == []
    bad = AsanaClient("nope", transport=httpx.MockTransport(fake.handler))
    e2 = create_app(make_settings(tmp_path / "b"), clock=clock, ha=ha, asana=bad).state.engine
    run(e2.asana.refresh())
    st = e2.asana.status()
    assert not st["ok"] and "refused the token" in st["error"]


def test_settings_validation(eng):
    from app.work import ValidationError
    with pytest.raises(ValidationError):
        eng.work.update_settings({"asana": {"cap": 5}})
    with pytest.raises(ValidationError):
        eng.work.update_settings({"asana": {"rules": [{"field": "Priority score", "at_least": "lots"}]}})
    s = eng.work.update_settings({"asana": {"tag": "#Stimworld", "rules": [
        {"field": "Status", "sort": "sideways", "bring": ["Blocked", "Next"], "leave": ["Next"], "markers": {"Blocked": "waiting", "X": "bogus"}},
        {"field": "Status"}]}})
    [r] = s["asana"]["rules"]  # one rule per field
    assert s["asana"]["tag"] == "stimworld" and r["markers"] == {"Blocked": "waiting"}
    assert r["sort"] == "none" and r["bring"] == ["Blocked"] and r["leave"] == ["Next"] and r["on"]


def multi(task, name, vals):
    task["custom_fields"].append({"gid": "f9", "name": name, "resource_subtype": "multi_enum", "number_value": None,
                                  "display_value": ", ".join(vals), "enum_value": None,
                                  "multi_enum_values": [{"name": v} for v in vals],
                                  "enum_options": [{"name": n} for n in ("Active", "Waiting on collaborator", "Set up", "Backlog", "Parked")]})


def test_multi_select_values_count_one_by_one(eng, fake):
    """A multi-select Statuses: "Active, Waiting on collaborator" is two values, not a third one."""
    for gid, vals in (("a1", ["Active"]), ("a2", ["Active", "Waiting on collaborator"]), ("a3", ["Set up", "Active", "Waiting on collaborator"]),
                      ("a4", ["Backlog"]), ("a5", ["Active", "Backlog"])):
        multi(fake.tasks[gid], "Statuses", vals)
    run(eng.asana.refresh())
    cfg = {"rules": [{"field": "Statuses", "bring": ["Active"], "leave": ["Backlog", "Parked"], "markers": {"Waiting on collaborator": "waiting"}}],
           "modified_days": 0, "due_days": 0, "tag": None}
    p = eng.asana.preview(cfg)
    statuses = next(f for f in p["fields"] if f["name"] == "Statuses")
    # in Asana's option order, each value once, with how many open tasks have it and how many come in
    assert [v["name"] for v in statuses["values"]] == ["Active", "Waiting on collaborator", "Set up", "Backlog", "Parked"]
    assert {v["name"]: (v["count"], v["in"]) for v in statuses["values"]}["Active"] == (4, 3)
    assert sorted(x["title"] for x in p["sample"]) == ["Fix checkout bug", "Plan Q1 roadmap", "Vendor contract"]  # a5 has Backlog: left out
    eng.work.update_settings({"asana": {**cfg, "enabled": True}})
    eng.asana.apply()
    items = {i["title"]: i for i in asana_items(eng)}
    assert items["Plan Q1 roadmap"]["waiting"] and not items["Fix checkout bug"]["waiting"]
    assert items["Plan Q1 roadmap"]["source_status"] == "Active, Waiting on collaborator"


def test_several_fields_sort_in_order(eng, fake):
    """The first field decides, the next settles ties; a dropdown sorts by Asana's option order."""
    for gid in ("a1", "a2", "a3", "a5"):
        fake.tasks[gid]["custom_fields"][0]["number_value"] = 50  # a tie on Priority score
    for gid, effort in (("a1", "L"), ("a2", "S"), ("a3", None), ("a5", "M")):
        f = fake.tasks[gid]["custom_fields"][2]
        f["enum_value"] = {"gid": "x", "name": effort} if effort else None
        f["display_value"] = effort
        f["enum_options"] = [{"name": "S"}, {"name": "M"}, {"name": "L"}]
    run(eng.asana.refresh())
    base = {"modified_days": 0, "due_days": 0, "tag": None}
    def order(rules_):
        return [x["title"] for x in eng.asana.preview({**base, "rules": rules_})["sample"]]
    prio = {"field": "Priority score", "sort": "high", "at_least": 50}
    assert order([prio, {"field": "Effort", "sort": "first"}])[:5] == \
        ["Old idea", "Someone else's launch › Review copy", "Plan Q1 roadmap", "Accessibility audit", "Fix checkout bug"]
    # smallest effort first among the 50s: S, M, L, then no Effort last
    assert order([prio, {"field": "Effort", "sort": "first"}])[2:6] == ["Plan Q1 roadmap", "Accessibility audit", "Fix checkout bug", "Vendor contract"]
    assert order([prio, {"field": "Effort", "sort": "last"}])[2:6] == ["Fix checkout bug", "Accessibility audit", "Plan Q1 roadmap", "Vendor contract"]
    # Effort first, then score: unticked fields don't count
    assert order([{**prio, "on": False}, {"field": "Effort", "sort": "first", "bring": ["S", "M", "L"]}]) == \
        ["Plan Q1 roadmap", "Accessibility audit", "Fix checkout bug"]
    # Lower first, and "at most"
    sample = eng.asana.preview({**base, "rules": [{"field": "Priority score", "sort": "low", "at_most": 10}]})["sample"]
    scores = [float(x["fields"][0][1]) for x in sample]
    assert scores and scores == sorted(scores) and max(scores) <= 10


def test_old_settings_move_across(eng):
    """Settings saved before 0.6 (one priority field, one status field) become two fields."""
    saved = {"priority_field": "Priority score", "status_field": "Status", "include_statuses": ["Blocked"],
             "exclude_statuses": ["On hold"], "min_priority": 75, "status_markers": {"Blocked": "waiting"}, "cap": 80}
    settings = eng.work.settings()
    settings["asana"] = saved
    eng.work.db.kv_set("settings", settings)
    cfg = eng.asana.config()
    assert cfg["cap"] == 80 and "priority_field" not in cfg
    assert [(r["field"], r["sort"], r["at_least"], r["bring"], r["leave"], r["markers"]) for r in cfg["rules"]] == [
        ("Priority score", "high", 75.0, [], [], {}), ("Status", "none", None, ["Blocked"], ["On hold"], {"Blocked": "waiting"})]


def test_all_open_tasks(eng):
    """Every open task comes in, except what a field leaves out, up to the most you allow."""
    run(eng.asana.refresh())
    cfg = {"all_open": True, "rules": [{"field": "Status", "leave": ["On hold"]}], "modified_days": 0, "due_days": 0, "tag": None, "cap": 1000}
    p = eng.asana.preview(cfg)
    open_tasks = [t for t in eng.asana.feed() if not t.get("completed")]
    on_hold = [t for t in open_tasks if (t["custom_fields"][1].get("enum_value") or {}).get("name") == "On hold"]
    nested = sum(1 for t in open_tasks if (t.get("parent") or {}).get("gid") in {"a1"})
    assert p["bringing"] == len(open_tasks) - len(on_hold) - nested
    assert p["by_reason"]["all"] > 200
    assert eng.asana.preview({**cfg, "cap": 50})["over_cap"] > 0



def test_dependencies_and_subtasks_follow_asana(eng, fake):
    """Asana's dependencies between tasks that are both here become dependencies here: Waiting
    until the other is done. Ones on tasks that aren't here are listed on the task."""
    fake.tasks["a3"]["dependencies"] = [{"gid": "a1", "name": "Fix checkout bug", "completed": False},
                                        {"gid": "t5", "name": "Backlog item 5", "completed": False}]
    fake.tasks["a1"]["dependents"] = [{"gid": "a3", "name": "Vendor contract", "completed": False}]
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    items = {i["title"]: i for i in asana_items(eng)}
    vendor = items["Vendor contract"]
    # a task of yours in the way comes in too, even outside the slice, connected
    assert sorted((c["kind"], c["title"], c["origin"]) for c in vendor["connections"]) == [
        ("depends_on", "Backlog item 5", "asana"), ("depends_on", "Fix checkout bug", "asana")]
    assert all(d["here"] for d in vendor["source_depends_on"])
    # one you make here stays when Asana changes
    eng.work.links.add("linked", vendor["id"], items["Plan Q1 roadmap"]["id"])
    # Asana drops the dependency, and the fix is done there
    fake.tasks["a3"]["dependencies"] = []
    fake.tasks["a1"]["dependents"] = []
    fake.tasks["a3"]["modified_at"] = fake.tasks["a1"]["modified_at"] = "2026-12-06T23:30:00Z"
    run(eng.asana.refresh(full=True))
    vendor = next(i for i in asana_items(eng) if i["title"] == "Vendor contract")
    assert [c["kind"] for c in vendor["connections"]] == ["linked"]
    assert "Backlog item 5" not in {i["title"] for i in asana_items(eng)}  # not in the way any more


def test_ticked_off_in_asana_frees_what_waits_on_it(eng, fake, ha):
    fake.tasks["a5"]["dependencies"] = [{"gid": "a2", "name": "Plan Q1 roadmap", "completed": False}]
    fake.tasks["a5"]["custom_fields"][1]["enum_value"] = {"gid": "e1", "name": "Next"}  # no marker from Status
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}, "notify_targets": ["notify.mobile_app_phone"]})
    eng.asana.apply()
    audit = next(i for i in asana_items(eng) if i["title"] == "Accessibility audit")
    assert audit["waiting"]
    fake.tasks["a2"]["completed"] = True
    run(eng.asana.refresh(full=True))
    assert not eng.work.item(audit["id"])["waiting"]
    assert eng.work.links.take_ready() == [audit["id"]]


def test_notes_and_next_steps(eng, fake):
    fake.tasks["a1"]["custom_fields"].append({"gid": "f9", "name": "Notes / Next Steps", "resource_subtype": "text",
                                              "display_value": "Waiting on QA sign-off, then deploy Thursday",
                                              "number_value": None, "enum_value": None})
    fake.tasks["a1"]["notes"] = "Long description"
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    fix = next(i for i in asana_items(eng) if i["title"] == "Fix checkout bug")
    assert fix["source_notes"] == [{"name": "Notes / Next Steps", "text": "Waiting on QA sign-off, then deploy Thursday"}]
    # the description too, when chosen: the next read asks Asana for it
    eng.work.update_settings({"asana": {"description": True}})
    run(eng.asana.refresh())
    assert any(c[2].get("opt_fields", "").endswith(",notes") for c in fake.calls if c[1].endswith("/tasks"))
    fix = eng.work.item(fix["id"])
    assert [n["name"] for n in fix["source_notes"]] == ["Notes / Next Steps", "Description"]


def test_reads_on_when_asana_wont_give_dependencies(eng, fake):
    fake.no_dependencies = True
    run(eng.asana.refresh())
    assert eng.asana.status()["ok"] and eng.asana.status()["cached"] == 409



def on_with(eng, **extra):
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True, **extra}})
    eng.asana.apply()
    return {i["title"]: i for i in asana_items(eng)}


def test_dependencies_made_here_go_to_asana(eng, fake):
    items = on_with(eng)
    vendor, plan = items["Vendor contract"], items["Plan Q1 roadmap"]
    run(eng.link_add({"kind": "dependency", "item": vendor["id"], "target": plan["id"]}))
    assert [d["gid"] for d in fake.tasks["a3"]["dependencies"]] == ["a2"]
    [c] = [c for c in eng.work.item(vendor["id"])["connections"] if c["kind"] == "depends_on"]
    assert c["origin"] == "asana" and c["title"] == "Plan Q1 roadmap"
    # still there after Asana is read again (it's in Asana now)
    run(eng.asana.refresh(full=True))
    assert any(c["kind"] == "depends_on" for c in eng.work.item(vendor["id"])["connections"])
    run(eng.link_remove(c["link"]))
    assert fake.tasks["a3"]["dependencies"] == []
    run(eng.asana.refresh(full=True))
    assert not any(c["kind"] == "depends_on" for c in eng.work.item(vendor["id"])["connections"])


def test_subtasks_made_here_go_to_asana(eng, fake):
    items = on_with(eng)
    fix, audit = items["Fix checkout bug"], items["Accessibility audit"]
    # an Asana task made a subtask of another
    run(eng.link_add({"kind": "subtask", "item": audit["id"], "target": fix["id"]}))
    assert fake.tasks["a5"]["parent"]["gid"] == "a1"
    assert eng.work.item(fix["id"])["subtask_progress"]["total"] == 3
    # a task of yours added as a subtask becomes an Asana subtask, assigned to you
    mine = eng.work.create_item({"title": "Check the refund emails", "description": "Use the template"})
    run(eng.link_add({"kind": "subtask", "item": mine["id"], "target": fix["id"]}))
    assert fake.created[-1] == {"name": "Check the refund emails", "assignee": "me", "notes": "Use the template"}
    mine = eng.work.item(mine["id"])
    assert mine["source"] == "asana" and mine["link"].startswith("https://app.asana.com/")
    # and through quick add
    item = run(eng.quick_add("Tell support > fix checkout", "work"))
    assert fake.created[-1]["name"] == "Tell support" and eng.work.item(item["id"])["source"] == "asana"
    run(eng.asana.refresh(full=True))
    assert eng.work.item(fix["id"])["subtask_progress"]["total"] == 5
    # ticked off here: done in Asana
    eng.work.complete(mine["id"])
    run(eng.asana.push_soon())
    gid = eng.db.one("SELECT source_id FROM items WHERE id = ?", (mine["id"],))["source_id"]
    assert fake.tasks[gid]["completed"]


def test_notes_edited_here_go_to_asana(eng, fake):
    fake.tasks["a1"]["custom_fields"].append({"gid": "f9", "name": "Notes / Next Steps", "resource_subtype": "text",
                                              "display_value": None, "number_value": None, "enum_value": None})
    items = on_with(eng, description=True)
    fix = items["Fix checkout bug"]
    assert fix["source_notes"] == [{"name": "Notes / Next Steps", "text": ""}, {"name": "Description", "text": ""}]
    run(eng.asana_notes(fix["id"], "Notes / Next Steps", "Deploy Thursday"))
    assert fake.tasks["a1"]["custom_fields"][-1]["display_value"] == "Deploy Thursday"
    run(eng.asana_notes(fix["id"], "Description", "Background"))
    assert fake.tasks["a1"]["notes"] == "Background"
    assert eng.work.item(fix["id"])["source_notes"][0]["text"] == "Deploy Thursday"



def test_titles_renamed_here_go_to_asana(eng, fake):
    """Sync to Asana renames the task there; the title here then follows Asana again. A subtask
    shown on its own as "Parent › Name" only sends the name."""
    items = on_with(eng)
    fix = items["Fix checkout bug"]
    assert fix["syncs"][0]["fields"] == ["title", "source_notes"]
    run(eng.asana_title(fix["id"], "Fix checkout bug on mobile"))
    assert fake.tasks["a1"]["name"] == "Fix checkout bug on mobile"
    assert eng.work.item(fix["id"])["title"] == "Fix checkout bug on mobile"
    # renamed here earlier, then synced: Asana gets it and later Asana renames come in again
    eng.work.update_item(fix["id"], {"title": "Checkout (mine)"})
    run(eng.asana_title(fix["id"], "Checkout bug, mobile"))
    assert fake.tasks["a1"]["name"] == "Checkout bug, mobile"
    assert eng.work.item(fix["id"])["title"] == "Checkout bug, mobile"
    fake.tasks["a1"]["name"] = "Checkout bug (Android)"
    run(eng.asana.refresh())
    eng.asana.apply()
    assert eng.work.item(fix["id"])["title"] == "Checkout bug (Android)"
    # a subtask on its own: only its name goes
    sub = next(i for i in asana_items(eng) if i["title"] == "Someone else's launch › Review copy")
    gid = eng.db.one("SELECT source_id FROM items WHERE id = ?", (sub["id"],))["source_id"]
    run(eng.asana_title(sub["id"], "Someone else's launch › Review the copy"))
    assert fake.tasks[gid]["name"] == "Review the copy"
    assert eng.work.item(sub["id"])["title"] == "Someone else's launch › Review the copy"
    with pytest.raises(ValidationError):
        run(eng.asana_title(sub["id"], "Someone else's launch › "))


def test_other_peoples_tasks_in_the_way_are_shown(eng, fake):
    """A task of someone else's that yours depends on: read from Asana, shown with who has it, when
    it's due, its status and its notes. Never brought in as a task."""
    other = make_task("x1", "Legal review of terms", "In progress", None, 0, 0, due="2026-12-10")
    other["assignee"] = {"name": "Rachel Ng"}
    other["custom_fields"].append({"gid": "f9", "name": "Notes / Next Steps", "resource_subtype": "text",
                                   "display_value": "Waiting on the vendor's redlines", "number_value": None, "enum_value": None})
    fake.others = {"x1": other}
    fake.tasks["a3"]["dependencies"] = [{"gid": "x1", "name": "Legal review", "completed": False},
                                        {"gid": "gone1", "name": "Old thing", "completed": False}]
    run(eng.asana.refresh())
    eng.work.update_settings({"asana": {**SLICE, "enabled": True}})
    eng.asana.apply()
    vendor = next(i for i in asana_items(eng) if i["title"] == "Vendor contract")
    legal, old = vendor["source_depends_on"]
    assert legal["name"] == "Legal review of terms" and legal["assignee"] == "Rachel Ng"
    assert legal["due"] == "2026-12-10" and legal["status"] == "In progress" and not legal["here"]
    assert legal["notes"] == [{"name": "Notes / Next Steps", "text": "Waiting on the vendor's redlines"}]
    assert old["unavailable"] and old["name"] == "Old thing"
    assert "Legal review of terms" not in {i["title"] for i in eng.work.items_for_state({}, {})}
    # read again only once it's 15 minutes old
    fake.reads = []
    run(eng.asana.refresh())
    assert fake.reads == []
    other["completed"] = True
    fake.clock_ahead = True
    eng.clock = lambda: NOW + timedelta(minutes=20)
    eng.asana.clock = eng.clock
    run(eng.asana.refresh())
    assert "x1" in fake.reads
    vendor = eng.work.item(vendor["id"])
    assert vendor["source_depends_on"][0]["completed"]
