import { expect, test } from "vitest";
import { lanesFor } from "./timegrid";

test("marks close together step aside, each into the first lane that's free", () => {
  expect(lanesFor([480, 480, 485, 600, 610, 700], 15)).toEqual([0, 1, 2, 0, 1, 0]);
});
test("no marks, no lanes", () => {
  expect(lanesFor([], 15)).toEqual([]);
});
