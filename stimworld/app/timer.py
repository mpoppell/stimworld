"""One timer at a time: a plain timer or a pomodoro.

A plain timer counts up against a task (or nothing in particular). A pomodoro runs focus
rounds and breaks: by default 25 minutes of focus, a 5 minute break, and a 20 minute break
after every 4th round. Time is logged per task from plain timers and focus rounds only.

Effects never wait for anything: every change is saved straight away, and what the change
means (a notification, an event for automations) is returned for the caller to send.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Callable

from .db import Database

DEFAULT_POMODORO = {
    "focus": 25, "short_break": 5, "long_break": 20, "rounds": 4,
    "auto_start_breaks": True, "auto_start_focus": False, "pause_for_meetings": True,
}
PHASE_NAMES = {"focus": "Focus", "short_break": "Short break", "long_break": "Long break", "running": "Timer"}
STATE_KEY = "timer"


class TimerError(Exception):
    """A timer action that doesn't fit the timer's state."""


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


class Timer:
    def __init__(self, db: Database, clock: Callable[[], datetime], settings: Callable[[], dict],
                 hold: Callable[[datetime], dict | None] | None = None) -> None:
        self.db = db
        self.clock = clock
        self.settings = settings
        self.hold = hold  # the meeting on at a time, if a focus round shouldn't start by itself then

    # ----- reading -----

    @property
    def state(self) -> dict | None:
        return self.db.kv_get(STATE_KEY)

    def _save(self, state: dict | None) -> None:
        self.db.kv_set(STATE_KEY, state)

    def pomodoro_settings(self) -> dict:
        merged = {**DEFAULT_POMODORO, **(self.settings().get("pomodoro") or {})}
        for key in ("focus", "short_break", "long_break"):
            merged[key] = max(1, min(240, int(merged[key])))
        merged["rounds"] = max(1, min(12, int(merged["rounds"])))
        return merged

    def view(self, now: datetime | None = None) -> dict:
        """What the screens and Home Assistant show."""
        now = now or self.clock()
        state = self.state
        if not state:
            return {"status": "idle", "phase": None, "mode": None}
        pomo = self.pomodoro_settings()
        out = dict(state)
        out["phase_name"] = PHASE_NAMES.get(state.get("phase"), "")
        out["rounds"] = pomo["rounds"]
        done = state.get("rounds_done", 0)
        if state.get("phase") == "focus" and state.get("status") != "waiting":
            out["round"] = done % pomo["rounds"] + 1
        else:
            out["round"] = (done - 1) % pomo["rounds"] + 1 if done else 1
        if state["status"] == "running" and state.get("ends_at"):
            out["remaining"] = max(0, int((datetime.fromisoformat(state["ends_at"]) - now).total_seconds()))
        if state["status"] == "running" and state.get("mode") == "timer":
            out["elapsed"] = int(state.get("banked", 0) + (now - datetime.fromisoformat(state["started_at"])).total_seconds())
        elif state.get("mode") == "timer":
            out["elapsed"] = int(state.get("banked", 0))
        return out

    # ----- time entries -----

    def _open_entry(self, state: dict, at: datetime) -> None:
        cur = self.db.run(
            "INSERT INTO time_entries (item_id, context, kind, intent, started_at) VALUES (?, ?, ?, ?, ?)",
            (state.get("item_id"), state.get("context"), state["mode"], state.get("intent"), _iso(at)))
        state["entry_id"] = cur.lastrowid

    def _close_entry(self, state: dict, at: datetime) -> None:
        if state.get("entry_id"):
            self.db.run("UPDATE time_entries SET ended_at = ? WHERE id = ? AND ended_at IS NULL",
                        (_iso(at), state["entry_id"]))
            state["entry_id"] = None

    # ----- actions -----

    def start(self, mode: str, item_id: int | None = None, intent: str | None = None,
              context: str | None = None) -> list[dict]:
        if mode not in ("timer", "pomodoro"):
            raise TimerError("Choose a timer or a pomodoro")
        now = self.clock()
        events: list[dict] = []
        with self.db.tx():
            old = self.state
            if old:
                self._close_entry(old, now)
                events.append({"type": "stopped", "item_id": old.get("item_id")})
            state = {"mode": mode, "item_id": item_id, "intent": (intent or "").strip()[:200] or None,
                     "context": context, "rounds_done": 0, "entry_id": None, "banked": 0,
                     "resume_item_id": None}
            # Starting a task's timer while a general timer runs: offer the general one back after.
            if old and old.get("status") == "running" and old.get("item_id") is None and item_id is not None \
                    and old.get("mode") == "timer":
                state["resume_general"] = {"intent": old.get("intent"), "context": old.get("context")}
            self._begin(state, "focus" if mode == "pomodoro" else "running", now)
            self._save(state)
        events.append({"type": "started", "phase": state["phase"], "item_id": item_id})
        return events

    def _begin(self, state: dict, phase: str, at: datetime) -> None:
        state["phase"] = phase
        state["status"] = "running"
        state["started_at"] = _iso(at)
        state["next"] = None
        state["warned"] = False
        if phase == "running":
            state["ends_at"] = None
        else:
            minutes = self.pomodoro_settings()[phase]
            state["ends_at"] = _iso(at + timedelta(minutes=minutes))
        if phase in ("focus", "running"):
            self._open_entry(state, at)

    def pause(self) -> list[dict]:
        now = self.clock()
        with self.db.tx():
            state = self.state
            if not state or state["status"] != "running":
                raise TimerError("Nothing is running")
            self._close_entry(state, now)
            if state.get("ends_at"):
                state["remaining"] = max(0, int((datetime.fromisoformat(state["ends_at"]) - now).total_seconds()))
            else:
                state["banked"] = state.get("banked", 0) + (now - datetime.fromisoformat(state["started_at"])).total_seconds()
            state["status"] = "paused"
            state["paused_at"] = _iso(now)
            self._save(state)
        return [{"type": "paused", "phase": state["phase"]}]

    def resume(self) -> list[dict]:
        now = self.clock()
        with self.db.tx():
            state = self.state
            if not state or state["status"] != "paused":
                raise TimerError("Nothing is paused")
            self._leave_meeting(state)
            state["status"] = "running"
            state["started_at"] = _iso(now)
            if state.get("remaining") is not None and state["phase"] != "running":
                state["ends_at"] = _iso(now + timedelta(seconds=state.pop("remaining")))
            if state["phase"] in ("focus", "running"):
                self._open_entry(state, now)
            state.pop("paused_at", None)
            self._save(state)
        return [{"type": "resumed", "phase": state["phase"]}]

    def stop(self) -> list[dict]:
        now = self.clock()
        with self.db.tx():
            state = self.state
            if not state:
                return []
            self._close_entry(state, now)
            self._save(None)
        events = [{"type": "stopped", "item_id": state.get("item_id")}]
        if state.get("resume_general"):
            events.append({"type": "offer_general", **state["resume_general"]})
        return events

    def skip(self) -> list[dict]:
        """End this pomodoro phase now and start the next one."""
        now = self.clock()
        with self.db.tx():
            state = self.state
            if not state or state.get("mode") != "pomodoro":
                raise TimerError("Skip works on a pomodoro")
            if state["status"] == "waiting":
                return self.start_next()
            ended = state["phase"]
            self._leave_meeting(state)
            self._close_entry(state, now)
            nxt = self._after(state, ended)
            self._begin(state, nxt, now)
            self._save(state)
        return [{"type": "phase_end", "ended": ended, "next": nxt, "started": True, "skipped": True}]

    def start_next(self) -> list[dict]:
        now = self.clock()
        with self.db.tx():
            state = self.state
            if not state or state["status"] != "waiting":
                raise TimerError("Nothing is waiting to start")
            self._leave_meeting(state)
            self._begin(state, state["next"], now)
            self._save(state)
        return [{"type": "started", "phase": state["phase"], "item_id": state.get("item_id")}]

    def _after(self, state: dict, ended: str) -> str:
        pomo = self.pomodoro_settings()
        if ended == "focus":
            state["rounds_done"] = state.get("rounds_done", 0) + 1
            return "long_break" if state["rounds_done"] % pomo["rounds"] == 0 else "short_break"
        return "focus"

    def tick(self) -> list[dict]:
        """Move a pomodoro on when a phase ends; warn once when a plain timer runs very long."""
        now = self.clock()
        events: list[dict] = []
        with self.db.tx():
            state = self.state
            if not state or state["status"] != "running":
                return []
            if state["mode"] == "timer":
                limit = float(self.settings().get("timer_limit_hours", 4))
                running = state.get("banked", 0) + (now - datetime.fromisoformat(state["started_at"])).total_seconds()
                if limit and running >= limit * 3600 and not state.get("warned"):
                    state["warned"] = True
                    self._save(state)
                    events.append({"type": "long_running", "hours": limit, "item_id": state.get("item_id")})
                return events
            pomo = self.pomodoro_settings()
            for _ in range(50):  # catch up after downtime, a phase at a time
                ends = datetime.fromisoformat(state["ends_at"])
                if now < ends:
                    break
                ended = state["phase"]
                self._close_entry(state, ends)
                nxt = self._after(state, ended)
                auto = pomo["auto_start_breaks"] if ended == "focus" else pomo["auto_start_focus"]
                held = self.hold(ends) if auto and nxt == "focus" and self.hold else None
                if held:
                    auto = False
                    state["meeting"] = {"id": held["id"], "title": held["title"], "status": "on", "held": True}
                if auto:
                    self._begin(state, nxt, ends)
                else:
                    state["status"] = "waiting"
                    state["next"] = nxt
                    state["ends_at"] = None
                    state["waiting_since"] = _iso(ends)
                events.append({"type": "phase_end", "ended": ended, "next": nxt, "started": auto,
                               "rounds_done": state.get("rounds_done", 0), "item_id": state.get("item_id"),
                               "held_for": held["title"] if held else None})
                if not auto:
                    break
            self._save(state)
        return events

    # ----- meetings -----

    def _leave_meeting(self, state: dict) -> None:
        """Going on by hand: a meeting that's still on won't pause this pomodoro again."""
        mark = state.pop("meeting", None)
        if mark and mark.get("status") == "on":
            state["meetings_skipped"] = [*state.get("meetings_skipped", []), mark["id"]][-20:]

    def skip_meeting(self, meeting_id: str) -> None:
        """Started during this meeting: it doesn't pause what you started."""
        with self.db.tx():
            state = self.state
            if state:
                state["meetings_skipped"] = [*state.get("meetings_skipped", []), meeting_id][-20:]
                self._save(state)

    def pause_for_meeting(self, meeting: dict) -> list[dict]:
        """Pause a running focus round because a meeting has started."""
        events = self.pause()
        with self.db.tx():
            state = self.state
            state["meeting"] = {"id": meeting["id"], "title": meeting["title"], "status": "on", "held": False}
            self._save(state)
        return [{**events[0], "meeting": meeting["title"]}]

    def next_meeting(self, meeting: dict) -> None:
        """Back to back: still paused, now for the next meeting."""
        with self.db.tx():
            state = self.state
            if state and state.get("meeting"):
                state["meeting"].update(id=meeting["id"], title=meeting["title"])
                self._save(state)

    def meeting_over(self) -> list[dict]:
        """The meeting (and any straight after it) has ended. The pomodoro waits for you to go on."""
        with self.db.tx():
            state = self.state
            mark = (state or {}).get("meeting")
            if not mark or mark.get("status") != "on":
                return []
            mark["status"] = "over"
            self._save(state)
        return [{"type": "meeting_over", "meeting": mark["title"], "held": mark["held"],
                 "item_id": state.get("item_id")}]

    # ----- totals -----

    def seconds_for(self, item_ids: list[int] | None = None, since: str | None = None) -> dict[int, int]:
        """Logged seconds per item (closed entries plus the one running now)."""
        now = _iso(self.clock())
        sql = ("SELECT item_id, SUM(strftime('%s', COALESCE(ended_at, :now)) - strftime('%s', started_at)) AS s "
               "FROM time_entries WHERE item_id IS NOT NULL")
        params: dict = {"now": now}
        if since:
            sql += " AND started_at >= :since"
            params["since"] = since
        sql += " GROUP BY item_id"
        rows = self.db.all(sql, params)
        totals = {r["item_id"]: int(r["s"] or 0) for r in rows}
        if item_ids is not None:
            return {i: totals.get(i, 0) for i in item_ids}
        return totals
