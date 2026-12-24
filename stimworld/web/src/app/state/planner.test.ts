import { expect, test } from "vitest";
import { fillGaps } from "./planner";
import type { Item } from "./types";

const task = (id: number, estimate: number | null) => ({ id, estimate, source_estimate: null, source_estimate_from: null }) as Item;

test("each task goes in the first gap it fits, on a round five minutes", () => {
  expect(fillGaps([[543, 575], [600, 700]], [task(1, 60), task(2, 30), task(3, 30)])).toEqual([
    { item: 1, time: "10:00" }, { item: 2, time: "09:05" }, { item: 3, time: "11:00" },
  ]);
});
test("a task too long for any gap is left out, and one with no estimate takes half an hour", () => {
  expect(fillGaps([[600, 640]], [task(1, 90), task(2, null), task(3, 15)])).toEqual([{ item: 2, time: "10:00" }]);
});
