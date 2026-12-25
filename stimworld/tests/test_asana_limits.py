"""Asana's limits: waiting as long as Asana asks when it says slow down, and saying so when a read of
your tasks stops at the page limit, against the pretend Asana API in test_asana."""

import httpx
import pytest

import app.asana
from app.asana import AsanaClient, AsanaError
from app.main import create_app

from .conftest import make_settings, run
from .test_asana import FakeAsana


class Slow:
    """Asana answering 429 for the next `times` reads of /tasks, with this Retry-After."""

    def __init__(self, fake: FakeAsana, retry_after: str, times: int = 1):
        self.fake, self.retry_after, self.times, self.refused = fake, retry_after, times, 0

    def handler(self, request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/tasks") and self.times > 0:
            self.times -= 1
            self.refused += 1
            self.fake.calls.append((request.method, request.url.path, dict(request.url.params)))
            return httpx.Response(429, headers={"Retry-After": self.retry_after},
                                  json={"errors": [{"message": "You have made too many requests recently."}]})
        return self.fake.handler(request)


class Time:
    def __init__(self):
        self.now = 1000.0
        self.slept: list[float] = []

    def __call__(self) -> float:
        return self.now

    async def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)
        self.now += seconds


@pytest.fixture
def fake():
    return FakeAsana()


@pytest.fixture
def time():
    return Time()


def engine_with(handler, tmp_path, clock, ha, time):
    client = AsanaClient("good-token", transport=httpx.MockTransport(handler), clock=time, sleep=time.sleep)
    return create_app(make_settings(tmp_path), clock=clock, ha=ha, asana=client).state.engine


def test_a_short_wait_is_waited_out_and_the_read_goes_on(fake, time):
    slow = Slow(fake, "7")
    client = AsanaClient("good-token", transport=httpx.MockTransport(slow.handler), clock=time, sleep=time.sleep)
    tasks = run(client.my_tasks("w1", "now"))
    assert len([t for t in tasks if not t["completed"]]) == 409
    assert time.slept == [7.0] and slow.refused == 1


def test_a_long_wait_is_kept_and_nothing_is_asked_until_it_has_passed(fake, tmp_path, clock, ha, time):
    slow = Slow(fake, "120")
    eng = engine_with(slow.handler, tmp_path, clock, ha, time)
    run(eng.asana.refresh())
    st = eng.asana.status()
    assert not st["ok"] and "slow down" in st["error"] and "2 minutes" in st["error"]
    assert time.slept == []  # too long to hold everything up: it waits between reads instead
    before = len(fake.calls)
    run(eng.asana.refresh())  # the next scheduled read, still inside Asana's wait: Asana isn't asked at all
    run(eng.asana.push_soon())
    assert len(fake.calls) == before and not eng.asana.status()["ok"]
    time.now += 121
    run(eng.asana.refresh())
    assert eng.asana.status()["ok"] and eng.asana.status()["cached"] == 409


def test_asana_still_saying_slow_down_after_a_short_wait_stops_the_read(fake, time):
    slow = Slow(fake, "5", times=10)
    client = AsanaClient("good-token", transport=httpx.MockTransport(slow.handler), clock=time, sleep=time.sleep)
    with pytest.raises(AsanaError, match="slow down"):
        run(client.my_tasks("w1", "now"))
    assert time.slept == [5.0, 5.0] and slow.refused == 3  # two short waits, then it waits between reads


def test_a_missing_or_odd_retry_after_waits_a_minute(fake, time):
    slow = Slow(fake, "soon")
    client = AsanaClient("good-token", transport=httpx.MockTransport(slow.handler), clock=time, sleep=time.sleep)
    with pytest.raises(AsanaError, match="a minute"):
        run(client.my_tasks("w1", "now"))


def test_reading_stopped_at_the_page_limit_is_reported_then_cleared(fake, tmp_path, clock, ha, time, monkeypatch):
    monkeypatch.setattr(app.asana, "MAX_PAGES", 2)
    eng = engine_with(fake.handler, tmp_path, clock, ha, time)
    run(eng.asana.refresh())
    st = eng.asana.status()
    assert st["ok"] and st["cut_short"] == 200 and st["cached"] == 200
    monkeypatch.setattr(app.asana, "MAX_PAGES", 120)
    run(eng.asana.refresh(full=True))
    st = eng.asana.status()
    assert st["ok"] and st["cut_short"] is None and st["cached"] == 409


def test_a_quick_read_stopped_at_the_page_limit_makes_the_next_read_a_full_one(fake, tmp_path, clock, ha, time, monkeypatch):
    eng = engine_with(fake.handler, tmp_path, clock, ha, time)
    run(eng.asana.refresh())
    for t in fake.tasks.values():  # everything changed at once
        t["modified_at"] = "2026-12-06T23:00:00Z"
    monkeypatch.setattr(app.asana, "MAX_PAGES", 1)
    run(eng.asana.refresh(full=False))
    assert eng.asana.status()["cut_short"] == 100
    monkeypatch.setattr(app.asana, "MAX_PAGES", 120)
    reads = len(fake.calls)
    run(eng.asana.refresh())
    calls = [c for c in fake.calls[reads:] if c[1].endswith("/tasks")]
    assert calls and "modified_since" not in calls[0][2]  # a full read, so nothing it missed stays missed
    assert eng.asana.status()["cut_short"] is None
