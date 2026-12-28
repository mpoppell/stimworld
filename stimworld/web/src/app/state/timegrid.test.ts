import { expect, test } from "vitest";
import { hoursShown, minuteAt, showHours, stretchTo } from "./timegrid";

test("a point on the grid is a time, snapped to 15 minutes and kept inside the day", () => {
  expect([0, 300, 599, -50, 650, 7].map((y) => minuteAt(0, 600, 540, 1020, y))).toEqual([540, 780, 1005, 540, 1005, 540]);
});

test("stretching a block: at least 15 minutes, in 15s", () => {
  expect([stretchTo(600, 640), stretchTo(600, 605), stretchTo(600, 600), stretchTo(600, 560)]).toEqual([45, 15, 15, 15]);
});

test("hours are shown at first, and the choice is kept", () => {
  expect(hoursShown()).toBe(true);
  showHours(false);
  expect(hoursShown()).toBe(false);
  showHours(true);
  expect(hoursShown()).toBe(true);
});
