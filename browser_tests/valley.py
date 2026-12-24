"""A valley with a made-up day in it, for the tests: its tasks, doses and saved layout are the same every run,
and what it sends to Stimworld is kept in a list instead."""
from __future__ import annotations

import copy
import json
import re
import time

from playwright.sync_api import Page, expect

LIVE = re.compile(r"window\.STIMWORLD = .*?;</script>", re.S)
# drawing is slow without a graphics card, and these tests are about what the valley does, not the picture (compare.py does that)
NO_DRAWING = "for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[n] = () => {};"


def _task(id: int, title: str, ctx: str, stage: str = "planned", **more) -> dict:
    return {"id": id, "title": title, "ctx": ctx, "stream": "Chores" if ctx == "home" else "Projects", "stage": stage,
            "importance": "normal", "supplies": 3, **more}


DAY = {
    "live": True, "day": 12, "finished": 4, "points": 200, "today_points": {"tasks": 3, "focus": 0, "total": 3},
    "tasks": [_task(1, "Write the test plan", "work", focus=True, importance="high", supplies=5, estimate=90, blocks=[2]),
              _task(2, "Review <b>the copy</b>", "work", waiting="Copy from Sam", overdue=True),
              _task(3, "Clean the green bin", "home", carried=True, subtasks=[1, 0]),
              _task(4, "Book the gutter clean", "home", "built")],
    "wellbeing": {"person": "Pat", "alerts": [], "low": [{"name": "Fish oil", "days": 6}], "doctor": None, "panel": None,
                  "doses": [{"name": "Vitamin D", "amount": "1 tablet", "at": "8:00am", "taken": False, "due": True, "status": "due", "tracker": 18, "reminder": 7},
                            {"name": "Iron", "amount": "", "at": "6:00pm", "taken": False, "due": False, "status": "later", "tracker": 19, "reminder": None}],
                  "water": {"today": 3, "goal": 8, "unit": "glasses", "step": 1}},
    "well_days": 3, "streamDone": {"Chores": 6, "Projects": 1}, "meetings_held": 6,
    "meetings": [{"title": "Stand-up", "at": "9:45am", "until": "10:00am", "ctx": "work", "now": False, "past": True},
                 {"title": "Sprint review", "at": "1:00pm", "until": "2:00pm", "ctx": "work", "now": True, "past": False}],
    "upcoming": [{"id": 9, "title": "Plan the roadmap", "day": "Friday", "ctx": "work", "stream": "Projects"}],
    "power": {"battery": 74, "solar": 1.2, "grid": None}, "dee": "docked", "weather": "Sunny",
}
LAYOUT = {"moves": {}, "swaps": {}, "added": [], "savedAt": 1, "city": {"roads": [], "zones": [], "props": [], "extra": 0, "nid": 1}}


class Valley:
    """`live` is what Stimworld answers with, `docs` what's saved, and `sent` every (method, path, body) the valley sent."""

    def __init__(self, page: Page, base: str, docs: dict | None = None):
        self.page, self.base, self.live, self.sent = page, base, copy.deepcopy(DAY), []
        self.docs = {"layout/valley": copy.deepcopy(LAYOUT), **(docs or {})}
        self._focus: dict[int, bool] = {}
        self.refuse: set[str] = set()  # paths that answer with an error
        page.add_init_script(NO_DRAWING)
        page.route(re.compile(re.escape(base) + r"landfall$"), self._serve)
        page.route(re.compile(re.escape(base) + "api/.*"), self._answer)

    def _serve(self, route) -> None:
        reply = route.fetch()
        html, n = LIVE.subn(lambda _: "window.STIMWORLD = " + json.dumps(self.live).replace("</", "<\\/") + ";</script>", reply.text(), count=1)
        assert n == 1, "the page has no live data to replace"
        route.fulfill(response=reply, body=html)

    def _answer(self, route) -> None:
        method, path = route.request.method, route.request.url[len(self.base) + 4:]
        if path == "stream":
            return route.fulfill(content_type="text/event-stream", body=": nothing yet\n\n")
        body = route.request.post_data_json if route.request.post_data else None
        if method != "GET":
            self.sent.append((method, path, body))
        if path in self.refuse:
            return route.fulfill(status=422, json={"detail": "No"})
        if path.startswith("game/doc/"):
            name = path[9:]
            if method == "PUT":
                self.docs[name] = body
            return route.fulfill(json={"exists": name in self.docs, "data": self.docs.get(name)})
        if path == "wellbeing/water":
            self.live["wellbeing"]["water"]["today"] += body["amount"]
            return route.fulfill(json={"water": self.live["wellbeing"]["water"]})
        if path == "game/dose":
            dose = next(d for d in self.live["wellbeing"]["doses"] if body.get("tracker") == d["tracker"] or body.get("reminder") == d["reminder"])
            dose.update({"due": False} if body.get("answer") == "snooze" else {"due": False, "taken": True, "status": "taken"})
        if done := re.fullmatch(r"items/(\d+)/(complete|reopen|markers)", path):
            task = next(t for t in self.live["tasks"] if t["id"] == int(done[1]))
            if done[2] == "markers":
                task.update(body)
            else:  # finishing takes a task out of Focus, and reopening puts it back, as Stimworld does
                if done[2] == "complete":
                    self._focus[task["id"]] = task.get("focus")
                    task.update({"stage": "built", "focus": False})
                else:
                    task.update({"stage": "planned", "focus": bool(self._focus.pop(task["id"], False))})
                self.live["points"] += task["supplies"] * (1 if done[2] == "complete" else -1)
        return route.fulfill(json=self.live)

    def open(self, hash: str = "") -> Page:
        self.page.goto("about:blank")
        self.page.goto(f"{self.base}landfall{hash}")
        expect(self.page.locator("#loading")).to_have_count(0, timeout=60_000)
        return self.page

    def until(self, check, what: str = "it", timeout: float = 10.0) -> None:
        """Wait for something the valley sends. The page's calls are answered while this waits, which time.sleep would stop."""
        end = time.monotonic() + timeout
        while not check():
            assert time.monotonic() < end, f"Waited {timeout}s for {what}"
            self.page.wait_for_timeout(100)

    @property
    def layout(self) -> dict:
        return self.docs["layout/valley"]

    @property
    def supplies(self) -> int:
        """What's left to build with, as the top bar shows it."""
        return int(re.search(r"Supplies (\d+)", self.page.locator("#chips").inner_text())[1])
