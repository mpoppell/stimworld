import { expect, test } from "vitest";
import { capacityLine, dayRange, phoneName, toggled, withCapacity } from "./settings";

test("work days are said the way people say them", () => {
  expect(dayRange([4, 0, 1, 2, 3])).toBe("Mon to Fri");
  expect(dayRange([0, 2, 4])).toBe("Mon, Wed and Fri");
  expect(dayRange([5, 6])).toBe("Sat and Sun");
  expect(dayRange([2])).toBe("Wed");
  expect(dayRange([])).toBe("no days");
});
test("a phone's name comes from its notify service", () => expect(phoneName("notify.mobile_app_pixel_9")).toBe("Pixel 9"));
test("choosing twice puts it back", () => {
  expect(toggled([1, 2], 3)).toEqual([1, 2, 3]);
  expect(toggled([1, 2, 3], 2)).toEqual([1, 3]);
});
test("capacity changes one day at a time, and a blank day is none", () => {
  expect(withCapacity(undefined, 4, "6")).toEqual([7.6, 7.6, 7.6, 7.6, 6, 0, 0]);
  expect(withCapacity([8, 8, 8, 8, 8, 2, 0], 5, "")).toEqual([8, 8, 8, 8, 8, 0, 0]);
  expect(capacityLine([7.6, 7.6, 7.6, 7.6, 7.6, 0, 0])).toBe("38h a week");
});
