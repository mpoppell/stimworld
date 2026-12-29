import { beforeEach, expect, test, vi } from "vitest";
import { addDays, ago, clock, dayName, dueDay, dueText, duration, minutes, mondayOf, now, todayIso, untouched } from "./dates";
import { setState } from "./store";
import type { State } from "./types";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-07T10:00:00") });
  setState({ now: new Date("2026-12-07T10:05:00").toISOString(), today: "2026-12-07" } as State);
});

test("the time is the server's, even when this device's clock is wrong", () => {
  expect(now()).toEqual(new Date("2026-12-07T10:05:00"));
  expect(todayIso()).toBe("2026-12-07");
});

test("days are counted across months and years", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
});

test("near days have names, others have dates", () => {
  expect(["2026-12-07", "2026-12-08", "2026-12-06"].map(dayName)).toEqual(["Today", "Tomorrow", "Yesterday"]);
  expect(dayName("2026-12-10")).toBe("Thursday");
  expect(dayName("2026-12-25")).toMatch(/25/);
  expect(dayName(null)).toBe("");
});

test("clocks and lengths of time", () => {
  expect([0, 65, 3725, -5].map(clock)).toEqual(["0:00", "1:05", "1:02:05", "0:00"]);
  expect([null, 59, 600, 3600, 5400].map(duration)).toEqual(["", "", "10 min", "1 h", "1 h 30 min"]);
});

test("how long ago", () => {
  const before = (minutes: number) => new Date(now().getTime() - minutes * 60_000).toISOString();
  expect([1, 30, 120, 2880].map((m) => ago(before(m)))).toEqual(["just now", "30 min ago", "2 h ago", "2 d ago"]);
  expect(ago(null)).toBe("");
});

test("a task counts as untouched after two weeks", () => {
  const before = (days: number) => new Date(now().getTime() - days * 86_400_000).toISOString();
  expect([13, 21, 90].map((d) => untouched(before(d)))).toEqual([null, "Untouched 3 weeks", "Untouched 3 months"]);
});

test("something due shows its day, with a time only when it has one", () => {
  expect(dueDay("2026-12-08")).toBe("2026-12-08");
  expect(dueDay(null)).toBeNull();
  expect(dueText("2026-12-08")).toBe("Tomorrow");
  expect(dueText("2026-12-08T00:00:00")).toBe("Tomorrow");
  expect(dueText("2026-12-08T08:00:00")).toMatch(/^Tomorrow 0?8(am|:00)?$/);
  expect(dueText("2026-12-08T08:30:00")).toMatch(/^Tomorrow 0?8:30/);
});

test("lengths in minutes, and the Monday of a week", () => {
  expect([45, 60, 90].map(minutes)).toEqual(["45 min", "1 h", "1 h 30 min"]);
  expect(minutes(150)).toBe("2 h 30 min");
  expect(["2026-12-07", "2026-12-13", "2026-12-14"].map(mondayOf)).toEqual(["2026-12-07", "2026-12-07", "2026-12-14"]);
});
