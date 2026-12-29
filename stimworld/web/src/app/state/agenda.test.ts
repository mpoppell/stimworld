import { beforeEach, expect, test, vi } from "vitest";
import { dayAgenda, eventsOn, nextUp } from "./agenda";
import { dayPlan, planSummary } from "./plan";
import { setState } from "./store";
import type { AgendaEvent, Item, State } from "./types";

const event = (title: string, start: string, end: string, more: Partial<AgendaEvent> = {}) =>
  ({ id: title, title, start: `2026-12-${start}`, end: `2026-12-${end}`, all_day: false, context: "work", ...more }) as AgendaEvent;
const item = (id: number, more: Partial<Item>) => ({ id, title: `Task ${id}`, status: "open", contexts: ["work"], ...more }) as Item;

function show(events: AgendaEvent[], items: Item[] = [], context = "work") {
  setState({
    now: new Date("2026-12-07T10:00:00").toISOString(), today: "2026-12-07", context: { context }, items,
    settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] },
    agenda: { first: "2026-12-07", last: "2026-12-20", events },
  } as unknown as State);
}
beforeEach(() => { vi.useFakeTimers({ now: new Date("2026-12-07T10:00:00") }); });

test("an event across midnight is cut to the day, and says which side it carries on", () => {
  show([event("Night shift", "07T22:00:00", "08T06:00:00")]);
  const [tonight] = eventsOn("2026-12-07"), [tomorrow] = eventsOn("2026-12-08");
  expect([tonight.began, tonight.continues, tonight.end]).toEqual([false, true, new Date("2026-12-08T00:00:00").toISOString()]);
  expect([tomorrow.began, tomorrow.continues]).toEqual([true, false]);
  expect(eventsOn("2026-12-09")).toEqual([]);
});

test("tasks with a time sit among the day's events, in order", () => {
  show([event("Stand-up", "07T11:00:00", "07T11:30:00")], [
    item(1, { planned_day: "2026-12-07", planned_time: "13:00", estimate: 45 }),
    item(2, { due: "2026-12-07T10:30:00" }),
    item(3, { due: "2026-12-07" }),
  ]);
  const { list } = dayAgenda("2026-12-07");
  expect(list.map((e) => e.title)).toEqual(["Task 2", "Stand-up", "Task 1"]);
  expect(list[2].end).toBe(new Date("2026-12-07T13:45:00").toISOString());
});

test("at Home, work events with a time are hidden and all-day ones stay", () => {
  show([event("Stand-up", "07T11:00:00", "07T11:30:00"), event("Leave", "07", "09", { all_day: true })], [], "home");
  const { allDay, list } = dayAgenda("2026-12-07");
  expect([allDay.length, list.length]).toEqual([1, 0]);
});

test("next up says what's on now, else what's coming and how soon", () => {
  show([event("Stand-up", "07T11:00:00", "07T11:30:00")]);
  expect(nextUp()).toMatch(/^Next: Stand-up at .+ \(in 1 h\)$/);
  show([event("Planning", "07T09:30:00", "07T10:30:00")]);
  expect(nextUp()).toMatch(/^Now: Planning, until /);
  show([]);
  expect(nextUp()).toBe("");
});

test("a day's plan counts the free time left, less meetings and planned tasks", () => {
  show([event("Workshop", "07T12:00:00", "07T14:00:00")], [item(1, { planned_day: "2026-12-07", planned_time: "15:00", estimate: 60 })]);
  const plan = dayPlan("2026-12-07");
  expect([plan.free, plan.planned]).toEqual([300, 60]);
  expect(plan.gaps).toEqual([[600, 720], [840, 900], [960, 1020]]);
  expect(planSummary(plan)).toBe("5 h free, 1 h planned, 4 h to spare");
});

test("a finished task stays where it was on the calendar, not just while it's open", async () => {
  const { weekTasks } = await import("./week");
  const { monthTasks } = await import("./month");
  show([], [
    item(1, { planned_day: "2026-12-07", planned_time: "13:00", status: "done", completed_at: "2026-12-07T13:40:00+11:00" }),
    item(2, { planned_day: "2026-12-04", status: "done", completed_at: "2026-12-04T09:00:00+11:00" }),  // finished on its day, last week
    item(3, { status: "done", completed_at: "2026-12-05T15:00:00+11:00" }),  // never planned: the day it was finished
    item(4, { planned_day: "2026-12-04" }),  // still open from before, so it's today's now
  ], "both");
  expect(dayAgenda("2026-12-07").list.map((e) => (e as { task?: Item }).task?.id)).toEqual([1]);
  const week = weekTasks("2026-11-30");
  expect(week.onDay("2026-12-04").map((i) => i.id)).toEqual([2]);
  expect(week.onDay("2026-12-05").map((i) => i.id)).toEqual([3]);
  expect(weekTasks("2026-12-07").onDay("2026-12-07").map((i) => i.id).sort()).toEqual([1, 4]);
  expect(monthTasks("2026-12-01", "2026-12-31")("2026-12-04").map((i) => i.id)).toEqual([2]);
  expect(week.unplanned.map((i) => i.id)).toEqual([]);
});

test("dayPlan counts other contexts' tasks as busy, without drawing them", () => {
  show([], [item(1, { contexts: ["home"], planned_day: "2026-12-07", planned_time: "10:00", estimate: 30 })]);
  const p = dayPlan("2026-12-07");
  expect(p.tasks).toEqual([]);
  expect(p.gaps[0]).toEqual([630, 1020]);
});

test("while a task's pomodoro is on a break its planned block stays hidden behind what was worked", () => {
  setState({
    now: new Date("2026-12-07T10:30:00").toISOString(), today: "2026-12-07", context: { context: "work" },
    items: [item(1, { planned_day: "2026-12-07", planned_time: "10:00", estimate: 30 })],
    settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] },
    agenda: { first: "2026-12-07", last: "2026-12-20", events: [] },
    timer: { status: "running", phase: "break", mode: "pomodoro", item_id: 1 },
    worked: [{ item_id: 1, start: new Date("2026-12-07T10:00:00").toISOString(), end: new Date("2026-12-07T10:25:00").toISOString() }],
  } as unknown as State);
  const p = dayPlan("2026-12-07");
  expect(p.tasks).toEqual([]);
  expect(p.timing).toBe(1);
});

test("moments for a day: doses with what happened, and each task's first reminder with when it was done", () => {
  const at = (hm: string, day = "07") => new Date(`2026-12-${day}T${hm}:00`).toISOString();
  setState({
    now: at("16:00"), today: "2026-12-07", context: { context: "both" },
    items: [item(1, { title: "Unload the laundry", status: "done" }), item(2, { title: "Unload the dishwasher" }), item(3, { title: "Bins out", status: "done" })],
    settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] },
    agenda: { first: "2026-12-07", last: "2026-12-20", events: [] },
    health: { medicines: [{ id: 9, name: "Morning tablet" }], dose_days: [
      { medicine_id: 9, day: "2026-12-07", time: "08:00", status: "taken", taken_at: at("08:12") },
      { medicine_id: 9, day: "2026-12-07", time: "20:00", status: "later", taken_at: null },
      { medicine_id: 9, day: "2026-12-06", time: "20:00", status: "missed", taken_at: null }] },
    reminders: [
      { item_id: 1, at: at("14:14"), done: at("15:02"), later: false },
      { item_id: 2, at: at("15:40"), done: null, later: false },
      { item_id: 3, at: at("21:00", "06"), done: at("07:30"), later: false }],
  } as unknown as State);
  const brief = (day: string) => dayPlan(day).moments.map((m) => [m.kind, m.minute, m.until, m.title, m.note]);
  expect(brief("2026-12-07")).toEqual([
    ["dose", 480, null, "Morning tablet", "taken 8:12 AM"],
    ["reminder", 854, 902, "Unload the laundry", "done 3:02 PM"],
    ["reminder", 940, 960, "Unload the dishwasher", "not done yet"],
    ["dose", 1200, null, "Morning tablet", "later"],
  ]);
  expect(brief("2026-12-06")).toEqual([
    ["dose", 1200, null, "Morning tablet", "missed"],
    ["reminder", 1260, 1440, "Bins out", "done Mon"],
  ]);
});

test("no Health copy and no reminders: no moments", () => {
  show([]);
  expect(dayPlan("2026-12-07").moments).toEqual([]);
});

test("a task finished weeks ago still draws from its record, and Work hides Home reminders", () => {
  const at = (hm: string) => new Date(`2026-12-07T${hm}:00`).toISOString();
  const state = (context: string) => setState({
    now: at("16:00"), today: "2026-12-07", context: { context }, items: [],
    settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] },
    agenda: { first: "2026-12-07", last: "2026-12-20", events: [] },
    reminders: [{ item_id: 5, at: at("14:14"), done: at("15:02"), later: false, title: "Old laundry", contexts: ["home"] }],
    worked: [{ item_id: 5, start: at("10:00"), end: at("10:25"), seconds: 1500, title: "Old laundry", contexts: ["home"] }],
    health: { medicines: [{ id: 9, name: "Tablet" }], dose_days: [{ medicine_id: 9, day: "2026-12-07", time: "08:00", status: "not answered", taken_at: null }] },
  } as unknown as State);
  state("home");
  const p = dayPlan("2026-12-07");
  expect(p.moments.map((m) => [m.title, m.note])).toEqual([["Tablet", "not answered"], ["Old laundry", "done 3:02 PM"]]);
  expect(p.worked.map((w) => w.item.title)).toEqual(["Old laundry"]);
  state("work");
  expect(dayPlan("2026-12-07").moments.map((m) => m.title)).toEqual(["Tablet"]);
});

test("a reminder's time drops its seconds, so it never reads after the time it was done", () => {
  setState({
    now: new Date("2026-12-07T23:00:00").toISOString(), today: "2026-12-07", context: { context: "both" },
    items: [item(1, { title: "Unload the laundry", status: "done" })],
    settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] },
    agenda: { first: "2026-12-07", last: "2026-12-20", events: [] },
    reminders: [{ item_id: 1, at: new Date("2026-12-07T22:42:50").toISOString(), done: new Date("2026-12-07T22:42:58").toISOString(), later: false }],
  } as unknown as State);
  expect(dayPlan("2026-12-07").moments.map((m) => [m.minute, m.until])).toEqual([[1362, 1362]]);
});

test("done more than six days later says the date, not a weekday that could be any week", () => {
  setState({
    now: new Date("2026-12-20T10:00:00").toISOString(), today: "2026-12-20", context: { context: "both" },
    items: [item(1, { title: "Late one", status: "done" }), item(2, { title: "Next day", status: "done" })],
    settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] },
    agenda: { first: "2026-12-07", last: "2026-12-20", events: [] },
    reminders: [
      { item_id: 1, at: new Date("2026-12-07T14:00:00").toISOString(), done: new Date("2026-12-16T09:00:00").toISOString(), later: false },
      { item_id: 2, at: new Date("2026-12-07T15:00:00").toISOString(), done: new Date("2026-12-08T09:00:00").toISOString(), later: false }],
  } as unknown as State);
  expect(dayPlan("2026-12-07").moments.map((m) => m.note)).toEqual([
    `done ${new Date("2026-12-16T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}`, "done Tue"]);
});
