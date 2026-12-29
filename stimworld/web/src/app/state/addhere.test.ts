import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findToAdd, putHere } from "./addhere";
import * as api from "./api";
import { setState } from "./store";
import type { Item, State } from "./types";

const item = (id: number, more: Partial<Item>) => ({ id, title: `Task ${id}`, status: "open", contexts: ["home"], streams: [], ...more }) as Item;
const show = (items: Item[]) => setState({
  now: new Date("2026-12-07T10:00:00").toISOString(), today: "2026-12-07", context: { context: "both" }, items,
  settings: { work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] }, agenda: { first: "2026-12-07", last: "2026-12-20", events: [] },
} as unknown as State);
beforeEach(() => { vi.useFakeTimers({ now: new Date("2026-12-07T10:00:00") }); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const titles = (zone: string, text: string) => findToAdd(text, zone).map((i) => i.title);

test("offers open tasks that match, titles starting with the text first", () => {
  show([item(1, { title: "Ring the bank" }), item(2, { title: "Bring the washing in" }), item(3, { title: "Ring Mum", status: "done" })]);
  expect(titles("today", "ring")).toEqual(["Ring the bank", "Bring the washing in"]);
  expect(titles("today", "  ")).toEqual([]);
});

test("doesn't offer a task that's already there", () => {
  show([
    item(1, { title: "Focus one", focus: true, planned_day: "2026-12-07" }), item(2, { title: "Focus two" }),
    item(3, { title: "Day one", planned_day: "2026-12-09" }), item(4, { title: "Stream one", streams: [5] }),
    item(6, { title: "Timed one", planned_day: "2026-12-09", planned_time: "10:00" }),
  ]);
  expect(titles("focus", "focus")).toEqual(["Focus two"]);
  expect(titles("today", "focus")).toEqual(["Focus two"]);
  expect(titles("day:2026-12-09", "one")).toEqual(["Focus one", "Stream one"]);
  expect(titles("stream:5", "one")).toEqual(["Focus one", "Day one", "Timed one"]);
  expect(titles("time:2026-12-09", "one")).toEqual(["Focus one", "Day one", "Stream one"]);
});

test("at most six", () => {
  show(Array.from({ length: 9 }, (_, n) => item(n + 1, { title: `Chore ${n + 1}` })));
  expect(findToAdd("chore", "today")).toHaveLength(6);
});

test("an existing task given a time goes to that day at that time", async () => {
  show([item(1, { title: "Ring the bank" })]);
  const act = vi.spyOn(api, "act").mockResolvedValue({});
  await putHere("time:2026-12-09", item(1, { title: "Ring the bank" }), 14 * 60);
  expect(act).toHaveBeenCalledWith("POST", "api/plan", { day: "2026-12-09", slots: [{ item: 1, time: "14:00" }] }, expect.anything());
});
