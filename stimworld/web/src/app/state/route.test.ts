import { beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { addDays, mondayOf, todayIso } from "./dates";
import { openEnd } from "./dialogs";
import { route, syncAddress } from "./route";
import { setState, ui } from "./store";
import { taskTable } from "./task-table";
import type { State } from "./types";

const VIEWS = [
  { id: "calendar", name: "Calendar", type: "calendar", source: "tasks", setup: { sub: "day" }, built_in: true },
  { id: "board", name: "Board", type: "board", source: "tasks", setup: {}, built_in: true },
  { id: "table", name: "Table", type: "table", source: "tasks", setup: {}, built_in: true },
  { id: "blueprint", name: "Blueprint", type: "tree", source: "things", setup: { mode: "tree" }, built_in: true },
];
let replaced: string[] = [];
const at = (hash: string) => { (globalThis as any).location.hash = hash; route(); };

beforeEach(() => {
  setState({ ...sample, views: VIEWS } as unknown as State);
  Object.assign(ui, { tab: undefined, tabDrafts: {}, tabBase: {}, taskTable: undefined, search: "", day: null, month: null, weekStart: null });
  replaced = [];
  vi.stubGlobal("window", { scrollTo: () => undefined });
  vi.stubGlobal("location", { hash: "" });
  vi.stubGlobal("history", { replaceState: (_s: unknown, _t: string, url: string) => { replaced.push(url); (globalThis as any).location.hash = url; } });
});

test("the old addresses move on", () => {
  const today = todayIso(), monday = mondayOf(today), later = addDays(today, 3);
  const moves: [string, string][] = [
    ["#/today", `#/v/calendar/day/${today}`], ["#/week", `#/v/calendar/week/${monday}`],
    [`#/week/${later}`, `#/v/calendar/day/${later}`], ["#/streams", "#/v/board"], ["#/blueprint", "#/v/blueprint"], ["", `#/v/calendar/day/${today}`],
  ];
  for (const [old, now] of moves) { at(old); expect(location.hash).toBe(now); }
});

test("the calendar's day and week are pages", () => {
  const today = todayIso(), later = addDays(today, 9);
  at(`#/v/calendar/day/${today}`);
  expect([ui.tab, ui.view, ui.day]).toEqual(["calendar", "today", null]);
  at(`#/v/calendar/day/${later}`);
  expect([ui.view, ui.day]).toEqual(["today", later]);
  at(`#/v/calendar/week/${mondayOf(later)}`);
  expect([ui.view, ui.day, ui.weekStart]).toEqual(["week", null, mondayOf(later)]);
  at("#/v/calendar/day/2026-13-45");
  expect([ui.view, ui.day]).toEqual(["today", null]);
});

test("the address follows the day shown", () => {
  const later = addDays(todayIso(), 2);
  at(`#/v/calendar/day/${later}`);
  syncAddress();
  expect(location.hash).toBe(`#/v/calendar/day/${later}`);
});

test("the calendar's month", () => {
  at("#/v/calendar/month/2027-02");
  expect([ui.view, ui.month]).toEqual(["month", "2027-02"]);
  syncAddress();
  expect(location.hash).toBe("#/v/calendar/month/2027-02");
  at(`#/v/calendar/month/${todayIso().slice(0, 7)}`);  // this month in full is a month like any other
  expect([ui.view, ui.month]).toEqual(["month", todayIso().slice(0, 7)]);
  at("#/v/calendar/month/2027-13");
  expect([ui.view, ui.month]).toEqual(["month", null]);
});

test("the month from this week has no date in its address", () => {
  at("#/v/calendar/month");
  expect([ui.view, ui.month]).toEqual(["month", null]);
  syncAddress();
  expect(location.hash).toBe("#/v/calendar/month");
});

test("a tab's type picks its page", () => {
  at("#/v/board");
  expect([ui.tab, ui.view, ui.streamsAs]).toEqual(["board", "streams", "list"]);
  at("#/v/table");
  expect([ui.tab, ui.view, ui.streamsAs]).toEqual(["table", "streams", "table"]);
  at("#/v/blueprint");
  expect([ui.tab, ui.view]).toEqual(["blueprint", "blueprint"]);
});

test("a query opens the view with it", () => {
  at("#/v/table?group=col:importance");
  expect([ui.tab, taskTable.look().group]).toEqual(["table", "col:importance"]);
});

test("unknown or unseen tab falls back to calendar", () => {
  at("#/v/zz");
  expect(ui.tab).toBe("calendar");
  setState({ ...sample, views: VIEWS, viewer: { level: "assigned", user_id: "em", name: "Em" } } as unknown as State);
  at("#/v/table");
  expect([ui.tab, ui.view]).toEqual(["calendar", "today"]);
});

test("the address follows what's on screen", () => {
  at("#/v/table");
  taskTable.setLook({ group: "col:due" });
  syncAddress();
  expect(location.hash).toBe("#/v/table?group=col%3Adue");
});

test("a medicine's address opens Health with its sheet", () => {
  at("#/health/medicine/3");
  expect([ui.view, ui.medicine]).toEqual(["health", 3]);
  at("#/health");
  expect(ui.medicine).toBeNull();
});

test("opening a medicine from a connection goes to its sheet in Health", () => {
  location.hash = "#/today";
  openEnd({ kind: "medicine", id: 7 });
  expect(location.hash).toBe("#/health/medicine/7");
});

test("an old address keeps how this device last showed it", () => {
  const kept = new Map([["sw-bp-mode", "table"], ["sw-streams-as", "table"]]);
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  at("#/blueprint");
  expect(location.hash).toBe("#/v/blueprint?mode=table");
  at("#/streams");
  expect([location.hash, ui.tab]).toEqual(["#/v/table", "table"]);
});
