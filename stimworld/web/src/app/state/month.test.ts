import { beforeEach, expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { dayLoad, isoWeek, monthDue, monthGrid } from "./month";
import { setState } from "./store";
import type { Item, State } from "./types";

beforeEach(() => {
  setState({ ...sample, context: { context: "both" }, settings: { ...sample.settings, work_start: "09:00", work_end: "17:00", working_days: [0, 1, 2, 3, 4] } } as unknown as State);
});

test("a month is whole weeks from Monday", () => {
  const feb = monthGrid("2027-02", true);
  expect(feb.length).toBe(4);
  expect(feb[0].days[0]).toEqual({ day: "2027-02-01", inMonth: true });
  const march = monthGrid("2026-03", true);
  expect(march.length).toBe(6);
  expect(march[0].days[0]).toEqual({ day: "2026-02-23", inMonth: false });
  expect(march[5].days[6]).toEqual({ day: "2026-04-05", inMonth: false });
  expect(march.flatMap((w) => w.days).filter((d) => d.inMonth).length).toBe(31);
});

test("work days only leaves out the days off", () => {
  const feb = monthGrid("2027-02", false);
  expect(feb[0].days.map((d) => d.day)).toEqual(["2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05"]);
  expect(feb[0].week).toBe(5);
});

test("weeks are numbered as ISO weeks", () => {
  expect([isoWeek("2026-12-28"), isoWeek("2027-01-04"), isoWeek("2027-01-03")]).toEqual([53, 1, 53]);
});

test("a day's load turns amber past its working hours, and red past half as much again", () => {
  const tasks = (...minutes: number[]) => minutes.map((estimate, id) => ({ id, estimate }) as unknown as Item);
  expect(dayLoad("2026-12-28", tasks(90, 90))).toEqual({ minutes: 180, level: "" });
  expect(dayLoad("2026-12-28", tasks(600))).toEqual({ minutes: 600, level: "over" });
  expect(dayLoad("2026-12-28", tasks(800))).toEqual({ minutes: 800, level: "far" });
  expect(dayLoad("2027-01-02", tasks(800))).toEqual({ minutes: 800, level: "" });  // a Saturday: no working hours
});

test("a task due on a day it isn't planned for is flagged there", () => {
  const item = { id: 9, title: "Due later", status: "open", planned_day: "2027-03-02", due: "2027-03-12", contexts: ["home"], streams: [] } as unknown as Item;
  setState({ ...sample, context: { context: "both" }, items: [item] } as unknown as State);
  const due = monthDue("2027-03-01", "2027-04-04");
  expect([due("2027-03-12").map((i) => i.id), due("2027-03-02")]).toEqual([[9], []]);
});
