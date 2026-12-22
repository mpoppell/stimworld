"""Meetings: remembered once connected, unbooked until matched, one occasion or a whole series."""

from .test_connections import task


def ev(uid, start, title="Stand-up", calendar="calendar.wrk", rid=None, end=None):
    return {"id": f"{calendar}:{uid}:{rid or start}", "calendar": calendar, "title": title, "start": start,
            "end": end or start, "all_day": False}


def titles(engine, event):
    return sorted(e["other"]["title"] for e in engine.work.meetings.occurrence_connections(event))


def test_unbooked_meeting_is_kept_and_shows_not_booked(engine):
    m = engine.work.meetings.create("Dermatologist appointment")
    clear = task(engine, "Clear skin")
    engine.work.links.add("dependency", clear[1], end=("meeting", m["id"]))
    entry = engine.work.connections.for_end(clear)[0]
    assert entry["other"]["title"] == "Dermatologist appointment" and entry["other"]["sub"] == "Not booked yet"


def test_match_suggested_by_a_shared_word(engine):
    mt = engine.work.meetings
    m = mt.create("Dermatologist appointment")
    derm = ev("d1", "2027-02-10T10:30:00+11:00", title="Dermatologist – Dr Lee", calendar="calendar.pops")
    team = ev("t1", "2027-01-05T09:00:00+11:00", title="Team appointment")
    mt.refresh([derm, team], ahead=True)
    assert [s["title"] for s in mt.suggestions(m["id"])] == ["Dermatologist – Dr Lee"]


def test_matching_takes_the_events_time(engine):
    mt = engine.work.meetings
    m = mt.create("Dermatologist appointment")
    derm = ev("d1", "2027-02-10T10:30:00+11:00", title="Dermatology", calendar="calendar.pops")
    matched = mt.match(m["id"], derm, every=False)
    assert (matched["start"], matched["event_key"], matched["title"]) == (derm["start"], derm["id"], "Dermatologist appointment")
    assert mt.suggestions(m["id"]) == []


def test_every_one_shows_on_each_occurrence(engine):
    mt = engine.work.meetings
    one, two = ev("su", "2027-01-05T09:00:00+11:00"), ev("su", "2027-01-12T09:00:00+11:00")
    series = mt.for_event(one, every=True)
    notes = task(engine, "Bring the sprint notes")
    engine.work.connections.add("connected", notes, ("meeting", series["id"]))
    mt.refresh([one, two])
    assert titles(engine, one) == ["Bring the sprint notes"] == titles(engine, two)
    assert one["series"] == two["series"] == "calendar.wrk:su" and one["meeting"] is None
    assert one["series_meeting"] == two["series_meeting"] == series["id"]


def test_moved_occurrence_keeps_the_series(engine):
    mt = engine.work.meetings
    one = ev("su", "2027-01-05T09:00:00+11:00")
    series = mt.for_event(one, every=True)
    engine.work.connections.add("connected", task(engine, "Agenda"), ("meeting", series["id"]))
    moved = ev("su", "2027-01-05T14:00:00+11:00", rid="2027-01-05T09:00:00+11:00", title="Stand-up (moved)")
    assert titles(engine, moved) == ["Agenda"]


def test_this_one_only_shows_on_that_occurrence(engine):
    mt = engine.work.meetings
    one, two = ev("su", "2027-01-05T09:00:00+11:00"), ev("su", "2027-01-12T09:00:00+11:00")
    only = mt.for_event(one, every=False)
    engine.work.connections.add("connected", task(engine, "Demo the outline"), ("meeting", only["id"]))
    mt.refresh([one, two])
    assert titles(engine, one) == ["Demo the outline"] and titles(engine, two) == []
    assert one["meeting"] == only["id"] and two["meeting"] is None


def test_series_shows_its_next_occurrence(engine, clock):
    clock.now = clock.now.replace(day=22)  # Tuesday 22 Dec: the 15th has been
    mt = engine.work.meetings
    one, two = ev("su", "2026-12-15T09:00:00+11:00"), ev("su", "2027-01-05T09:00:00+11:00")
    series = mt.for_event(one, every=True)
    mt.refresh([one, two])
    assert mt.get(series["id"])["start"] == two["start"]
    assert mt.sub(mt.get(series["id"])).startswith("next Tue 5 Jan")


def test_leads_to_a_series_plans_before_the_next_one_once(engine):
    mt = engine.work.meetings
    one, two = ev("su", "2027-01-05T09:00:00+11:00"), ev("su", "2027-01-12T09:00:00+11:00")
    series = mt.for_event(one, every=True)
    mt.refresh([one, two])
    prep = task(engine, "Prepare the demo")
    engine.work.links.add("leads_to", prep[1], end=("meeting", series["id"]), lead_days=1)
    assert engine.work.item(prep[1])["planned_day"] == "2027-01-04"
    mt.refresh([two])
    assert engine.work.item(prep[1])["planned_day"] == "2027-01-04"


def test_matched_meeting_off_the_calendar_is_marked(engine):
    mt = engine.work.meetings
    one = ev("x1", "2027-01-06T11:00:00+11:00", title="Physio")
    m = mt.for_event(one, every=False)
    mt.refresh([], window=("2027-01-01", "2027-01-14"))
    assert mt.get(m["id"])["off_calendar"] == 1
    assert mt.sub(mt.get(m["id"])) == "No longer on your calendar"
    mt.refresh([one], window=("2027-01-01", "2027-01-14"))
    assert mt.get(m["id"])["off_calendar"] == 0


def test_a_meeting_further_out_than_read_keeps_its_time(engine):
    mt = engine.work.meetings
    far = ev("x2", "2027-06-01T11:00:00+10:00", title="Annual check-up")
    m = mt.for_event(far, every=False)
    mt.refresh([], window=("2027-01-01", "2027-01-14"))
    assert mt.get(m["id"])["off_calendar"] == 0 and mt.get(m["id"])["start"] == far["start"]


def test_no_uid_series_falls_back_to_title(engine):
    from app.meetings import series_key
    a = {"id": "calendar.pops::2027-01-05T09:00:00", "calendar": "calendar.pops", "title": "Fortnightly  Physio"}
    assert series_key(a) == "calendar.pops:title:fortnightly physio"


def test_the_agenda_marks_series_and_reads_ahead_for_meetings(engine, ha):
    from datetime import timedelta

    from .conftest import run
    reads = []
    real = engine.agenda.fetch

    async def counting(entity_id, start, end):
        reads.append((entity_id, start[:10], end[:10]))
        return await real(entity_id, start, end)

    engine.agenda.fetch = counting
    ha.calendars["calendar.wrk"] = [{"summary": "Dermatology – Dr Lee", "uid": "d1",
                                     "start": {"dateTime": "2027-02-10T10:30:00+11:00"},
                                     "end": {"dateTime": "2027-02-10T11:00:00+11:00"}}]
    engine.work.update_settings({"calendars": {"calendar.wrk": "work"}})
    run(engine.refresh_agenda())
    assert not any(e[2] > "2027-01-01" for e in reads)  # no meetings yet: no reading ahead
    m = engine.work.meetings.create("Dermatologist")
    run(engine.refresh_agenda())
    today = engine.clock().date()
    assert ("calendar.wrk", today.isoformat(), (today + timedelta(days=91)).isoformat()) in reads
    assert [s["title"] for s in engine.work.meetings.suggestions(m["id"])] == ["Dermatology – Dr Lee"]
    n = len(reads)
    run(engine.refresh_agenda())
    assert not any(r[2] > "2027-01-01" for r in reads[n:])  # once a day


def test_marking_events_doesnt_make_every_read_a_change(engine, ha):
    from .conftest import run
    ha.calendars["calendar.wrk"] = [{"summary": "Stand-up", "uid": "su",
                                     "start": {"dateTime": "2026-12-08T09:00:00+11:00"},
                                     "end": {"dateTime": "2026-12-08T09:15:00+11:00"}}]
    engine.work.update_settings({"calendars": {"calendar.wrk": "work"}})
    run(engine.refresh_agenda())
    assert engine.agenda.events[0]["series"] == "calendar.wrk:su"
    assert run(engine.agenda.refresh({"calendar.wrk": "work"}, engine.clock())) is False


def test_a_rescheduled_one_off_keeps_its_connections(engine):
    mt = engine.work.meetings
    first = ev("derm1", "2027-01-06T11:00:00+11:00", title="Dermatology")
    m = mt.for_event(first, every=False)
    engine.work.connections.add("connected", task(engine, "Bring the cream"), ("meeting", m["id"]))
    moved = ev("derm1", "2027-01-08T14:00:00+11:00", title="Dermatology")  # no recurrence id: its id has the new time
    mt.refresh([moved], window=("2027-01-01", "2027-01-14"))
    after = mt.get(m["id"])
    assert (after["start"], after["event_key"], after["off_calendar"]) == (moved["start"], moved["id"], 0)
    assert moved["meeting"] == m["id"]
    assert titles(engine, moved) == ["Bring the cream"]
