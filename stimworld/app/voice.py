"""Voice (Assist)
For: what Home Assistant's Assist may ask of tasks, with the integration's key: what's next, complete, plan, start timing,
move the rest, and a list of a day's tasks for the AI assistant. Each answer is {"speech": "..."}, ready to say.
Remember: anyone in the house may ask, as with Home Assistant's to-do lists, so a Health task never comes up here.
Fixed sentences live in the integration (sentences.yaml); this file decides what they do."""

from __future__ import annotations

from datetime import date, timedelta

from fastapi import Body, FastAPI

from .spoken import match_tasks, when_from


def _clock(hhmm: str) -> str:
    h, m = (int(x) for x in hhmm.split(":"))
    return f"{h % 12 or 12}{f':{m:02d}' if m else ''} {'am' if h < 12 else 'pm'}"


def _day(d: date, today: date) -> str:
    if d == today:
        return "today"
    if d == today + timedelta(days=1):
        return "tomorrow"
    return f"{d.strftime('%A')} {d.day} {d.strftime('%B')}"


def _either(titles: list[str]) -> str:
    titles = titles[:3]
    return titles[0] if len(titles) == 1 else f"{', '.join(titles[:-1])} or {titles[-1]}"


def add_routes(app: FastAPI, engine) -> None:
    def now():
        return engine.clock().astimezone(engine.tz)

    def tasks() -> list[dict]:
        return [i for i in engine.work.items_for_state({}, {}) if i["status"] == "open" and not i["health"]]

    def on(day: str) -> list[dict]:
        mine = [i for i in tasks() if i["planned_day"] == day]
        return [i for i in mine if not i["planned_time"]] + sorted((i for i in mine if i["planned_time"]), key=lambda i: i["planned_time"])

    def say(text: str) -> dict:
        return {"speech": text}

    def find(said: str) -> tuple[dict | None, dict | None]:
        found = match_tasks(said, tasks())
        if not found:
            return None, say(f"I couldn't find a task called {said.strip()}.")
        if len(found) > 1:
            return None, say(f"Which one: {_either([t['title'] for t in found])}?")
        return found[0], None

    @app.get("/api/integration/voice/next")
    def whats_next() -> dict:
        n = now()
        today, clock = n.date().isoformat(), n.strftime("%H:%M")
        timing = (engine.timer.state or {}).get("item_id")
        planned = on(today)
        coming = [i for i in planned if i["planned_time"] and i["planned_time"] >= clock and i["id"] != timing][:2]
        on_now = next((i for i in tasks() if i["id"] == timing), None)
        lead = f"You're on {on_now['title']}. " if on_now else ""
        if coming:
            parts = [f"{i['title']} at {_clock(i['planned_time'])}" for i in coming]
            return say(f"{lead}Next: {', then '.join(parts)}.")
        top = next((i for i in planned if i["focus"]), None) or next((i for i in planned if i["id"] != timing), None)
        if top:
            return say(f"{lead}Next up: {top['title']}.")
        return say(f"{lead}Nothing else is planned for today." if lead else "Nothing is planned for today.")

    @app.post("/api/integration/voice/complete")
    async def complete(payload: dict = Body(default={})) -> dict:
        task, answer = find(str(payload.get("task") or ""))
        if not task:
            return answer
        await engine.item_action(task["id"], "complete")
        return say(f"Done: {task['title']}.")

    @app.post("/api/integration/voice/plan")
    async def plan(payload: dict = Body(default={})) -> dict:
        today = now().date()
        when = when_from(str(payload.get("when") or ""), today)
        if not when:
            return say("I didn't catch when. Try a day like Saturday or tomorrow.")
        task, answer = find(str(payload.get("task") or ""))
        if not task:
            if answer["speech"].startswith("I couldn't"):
                said = str(payload.get("task") or "").strip()
                return say(f"I couldn't find a task called {said}. Say add {said} to my list to make it.")
            return answer
        day, at = when
        await engine.item_update(task["id"], {"planned_day": day, **({"planned_time": at} if at else {})})
        spoken = _day(date.fromisoformat(day), today)
        return say(f"Planned {task['title']} for {spoken}{f' at {_clock(at)}' if at else ''}.")

    @app.post("/api/integration/voice/start")
    async def start(payload: dict = Body(default={})) -> dict:
        task, answer = find(str(payload.get("task") or ""))
        if not task:
            return answer
        await engine.timer_action("start", {"mode": "pomodoro", "item_id": task["id"]})
        return say(f"Started a pomodoro on {task['title']}.")

    @app.post("/api/integration/voice/move-rest")
    async def move_rest() -> dict:
        n = await engine.move_rest_now()
        return say("Nothing to move." if not n else f"Moved {n} task{'' if n == 1 else 's'} to free time.")

    @app.get("/api/integration/voice/list")
    def day_list(day: str = "today") -> dict:
        today = now().date()
        when = when_from(day, today)
        if not when:
            return say("I didn't catch which day.")
        d = date.fromisoformat(when[0])
        name = _day(d, today)
        items = on(d.isoformat())
        if not items:
            return say(f"Nothing is planned for {name}.")
        words = [f"{i['title']} at {_clock(i['planned_time'])}" if i["planned_time"] else i["title"] for i in items[:10]]
        more = f"; and {len(items) - 10} more" if len(items) > 10 else ""
        return say(f"{name[0].upper()}{name[1:]}: {'; '.join(words)}{more}.")
