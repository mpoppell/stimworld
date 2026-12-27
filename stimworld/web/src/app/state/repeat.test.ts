import { expect, test } from "vitest";
import { presetOf, repeatText, ruleFor } from "./repeat";

test("a rule in a few words", () => {
  expect(repeatText({ every: 1, unit: "day" })).toBe("Every day");
  expect(repeatText({ every: 3, unit: "day" })).toBe("Every 3 days");
  expect(repeatText({ every: 1, unit: "week", on: [0, 1, 2, 3, 4] })).toBe("Every weekday");
  expect(repeatText({ every: 1, unit: "week", on: [1, 3] })).toBe("Every Tue, Thu");
  expect(repeatText({ every: 2, unit: "week", on: [0] })).toBe("Every 2 weeks on Mon");
  expect(repeatText({ every: 1, unit: "month", by: "weekday" })).toBe("Every month, same weekday");
  expect(repeatText({ every: 1, unit: "year" })).toBe("Every year");
  expect(repeatText({ every: 3, unit: "day", after_done: true })).toBe("3 days after done");
  expect(repeatText(null)).toBe("");
});

test("each choice makes a rule from the task's day", () => {
  const tuesday = "2026-12-29";
  expect(ruleFor("never", tuesday)).toBeNull();
  expect(ruleFor("daily", tuesday)).toEqual({ every: 1, unit: "day" });
  expect(ruleFor("weekdays", tuesday)).toEqual({ every: 1, unit: "week", on: [0, 1, 2, 3, 4] });
  expect(ruleFor("weekly", tuesday)).toEqual({ every: 1, unit: "week", on: [1] });
  expect(ruleFor("monthly", tuesday)).toEqual({ every: 1, unit: "month", day: 29 });
  expect(ruleFor("yearly", tuesday)).toEqual({ every: 1, unit: "year", day: 29 });
});

test("a rule shows as its choice, or Custom", () => {
  expect(presetOf(null)).toBe("never");
  expect(presetOf({ every: 1, unit: "week", on: [0, 1, 2, 3, 4] })).toBe("weekdays");
  expect(presetOf({ every: 1, unit: "week", on: [1] })).toBe("weekly");
  expect(presetOf({ every: 2, unit: "week", on: [1] })).toBe("custom");
  expect(presetOf({ every: 1, unit: "day", after_done: true })).toBe("custom");
});
