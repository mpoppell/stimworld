import { expect, test } from "vitest";
import { slotTime } from "./slots";

test("a slot after a row starts when that row ends", () => {
  expect(slotTime([{ start: 540, end: 600 }], 1, 30, 0)).toBe(600);
});
test("a slot before the first row ends when that row starts", () => {
  expect(slotTime([{ start: 600, end: 630 }], 0, 30, 0)).toBe(570);
});
test("an empty list starts at the earliest time", () => {
  expect(slotTime([], 0, 30, 545)).toBe(545);
});
test("never before the earliest time", () => {
  expect(slotTime([{ start: 480, end: 510 }], 0, 30, 540)).toBe(540);
});
test("snapped to five minutes", () => {
  expect(slotTime([{ start: 540, end: 602 }], 1, 30, 0)).toBe(605);
});
