import { expect, it } from "vitest";
import { PAL } from "./palette";

it("has a real colour for every name, apart from the window glass marker", () => {
  const { glass, ...colours } = PAL;
  expect(Object.entries(colours).filter(([, hex]) => !/^#[0-9a-f]{6}$/.test(hex))).toEqual([]);
  expect(Object.values(colours)).not.toContain(glass); // or things painted that colour would turn into windows
});
