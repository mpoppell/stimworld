import { describe, expect, it } from "vitest";
import { iconSize } from "./icons";

describe("icon sizes", () => {
  it("keep their size, named, so they follow the text size", () => {
    for (const px of [14, 16, 18, 20, 24, 32, 36] as const) expect(iconSize(px)).toBe(`var(--icon-${px})`);
  });
});
