import { expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { filterText, passes, type Filter } from "./table-filters";
import { setState } from "./store";
import { addDays, todayIso } from "./dates";

setState(sample);
const passing = (type: "text" | "number" | "date" | "choice", f: Filter, values: unknown[]) => values.filter((v) => passes(v, type, f));

test("text", () => {
  const values = ["Red paint", "Blue", ""];
  expect(passing("text", { op: "contains", value: "PAINT" }, values)).toEqual(["Red paint"]);
  expect(passing("text", { op: "not_contains", value: "paint" }, values)).toEqual(["Blue", ""]);
  expect(passing("text", { op: "is", value: "blue" }, values)).toEqual(["Blue"]);
  expect(passing("text", { op: "empty" }, values)).toEqual([""]);
  expect(passing("text", { op: "not_empty" }, values)).toEqual(["Red paint", "Blue"]);
});
test("numbers, which are sometimes kept as text", () => {
  const values = ["9", 10, "100", ""];
  expect(passing("number", { op: "gt", value: "9" }, values)).toEqual([10, "100"]);
  expect(passing("number", { op: "lte", value: "10" }, values)).toEqual(["9", 10]);
  expect(passing("number", { op: "ne", value: "10" }, values)).toEqual(["9", "100", ""]);
});
test("dates", () => {
  const today = todayIso(), values = [addDays(today, -1), today, addDays(today, 5), ""];
  expect(passing("date", { op: "past" }, values)).toEqual([addDays(today, -1)]);
  expect(passing("date", { op: "next", value: "4" }, values)).toEqual([today]);
  expect(passing("date", { op: "after", value: today }, values)).toEqual([addDays(today, 5)]);
});
test("choices", () => {
  const values = ["Good", "Worn", ""];
  expect(passing("choice", { op: "any", values: ["Good"] }, values)).toEqual(["Good"]);
  expect(passing("choice", { op: "none", values: ["Good"] }, values)).toEqual(["Worn", ""]);
});
test("a filter in words", () => {
  expect(filterText("Cost", "number", { op: "gte", value: "10" })).toBe("Cost ≥ 10");
  expect(filterText("Warranty", "date", { op: "next", value: "30" })).toBe("Warranty within 30 days");
  expect(filterText("Warranty", "date", { op: "past" })).toBe("Warranty has passed");
  expect(filterText("Kind", "choice", { op: "any", values: ["Room", "Plant"] })).toBe("Kind is any of Room, Plant");
});
