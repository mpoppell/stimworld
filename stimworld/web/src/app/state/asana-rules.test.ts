import { expect, test } from "vitest";
import { type AsanaField, bringOf, moved, newRule, placeOf, ruleSummary, setBring, setMarker } from "./asana-rules";

const score = newRule({ name: "Score", type: "number" } as AsanaField), stage = newRule({ name: "Stage", type: "enum" } as AsanaField);

test("a value is always, never or maybe brought in, never two at once", () => {
  const always = { ...stage, ...setBring(stage, "Doing", "in") };
  expect(bringOf(always, "Doing")).toBe("in");
  const never = { ...always, ...setBring(always, "Doing", "out") };
  expect([bringOf(never, "Doing"), never.bring]).toEqual(["out", []]);
  expect(bringOf({ ...never, ...setBring(never, "Doing", "") }, "Doing")).toBe("");
});
test("only fields that are on and sort have a place", () => {
  const rules = [stage, score, { ...stage, field: "Size", sort: "first" as const }];
  expect(rules.map((r) => placeOf(rules, r))).toEqual(["", "1st", "then 2"]);
});
test("the summary says what's been chosen", () => {
  expect(ruleSummary(stage)).toBe("Sorting only: no values chosen.");
  expect(ruleSummary({ ...stage, bring: ["A", "B", "C", "D", "E", "F"], leave: ["G"], ...setMarker(stage, "A", "waiting") }))
    .toBe("Always: A, B, C, D and 2 more. Never: G. Markers: 1");
});
test("moving keeps everything, and past the end does nothing", () => {
  expect(moved(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  expect(moved(["a", "b"], 1, 2)).toEqual(["a", "b"]);
});
