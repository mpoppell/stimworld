import { expect, test } from "vitest";
import { clockLabel, endOf, hourOf, suppliesAt, type ReplayWeek } from "./replay";

const week = {
  week: "2026-12-07", this_week: false, now: null,
  days: [{ date: "2026-12-07", supplies: 8, logged_minutes: 0, capacity_minutes: 456 }, { date: "2026-12-08", supplies: 40, logged_minutes: 0, capacity_minutes: 456 },
    ...[9, 10, 11, 12, 13].map((n) => ({ date: `2026-12-${n}`, supplies: 0, logged_minutes: 0, capacity_minutes: 0 }))],
  events: [{ kind: "done", day: 0, hour: 9, points: 3 }, { kind: "done", day: 0, hour: 15, points: 5 }, { kind: "done", day: 1, hour: 10, points: 30 }],
  summary: { done: 3, by_stream: {}, logged_minutes: 0, capacity_minutes: 0, carried: [], next_week: [] },
} as unknown as ReplayWeek;

test("the playhead counts hours from Monday midnight, and a week being lived ends now", () => {
  expect(hourOf({ day: 2, hour: 15.5 })).toBe(63.5);
  expect(endOf(week)).toBe(168);
  expect(endOf({ ...week, now: { day: 3, hour: 14 } })).toBe(86);
});

test("supplies tick up as work is finished, and a day ends on its real total", () => {
  expect([suppliesAt(week, 8), suppliesAt(week, 9), suppliesAt(week, 16), suppliesAt(week, 23.99)]).toEqual([0, 3, 8, 8]);
  expect(suppliesAt(week, 24 + 11)).toBe(38);  // 8, then 30 of the day's 40 so far
  expect(suppliesAt(week, 48)).toBe(48);  // the day's total, with focus, once it's over
});

test("says where the playhead is in words", () => {
  expect([clockLabel(0), clockLabel(24 + 15.5), clockLabel(6 * 24 + 12), clockLabel(168)]).toEqual(["Mon 12am", "Tue 3:30pm", "Sun 12pm", "End of Sunday"]);
});
