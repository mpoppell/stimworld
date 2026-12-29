import { describe, expect, it } from "vitest";
import { iconSize } from "./icons";

describe("icon sizes", () => {
  it("snap to the four shared sizes, which follow the text size", () => {
    expect(iconSize(14)).toBe("var(--icon-sm)");
    expect(iconSize(16)).toBe("var(--icon-sm)");
    expect(iconSize(18)).toBe("var(--icon-md)");
    expect(iconSize(20)).toBe("var(--icon-md)");
    expect(iconSize(24)).toBe("var(--icon-lg)");
    expect(iconSize(28)).toBe("var(--icon-xl)");
    expect(iconSize(32)).toBe("var(--icon-xl)");
    expect(iconSize(36)).toBe("var(--icon-xl)");
  });
});
