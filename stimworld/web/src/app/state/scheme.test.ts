import { describe, expect, it } from "vitest";
import { MARKERS, SEEDS, primaryOf, schemeFor } from "./scheme";

describe("the colour recipe shared with scripts/theme", () => {
  it("gives today's Home colours from the Home seed", () => {
    expect(SEEDS.home).toBe("#a8612a");
    expect(schemeFor(SEEDS.home, false)["--md-sys-color-primary"]).toBe("#8a5023");
    expect(schemeFor(SEEDS.home, true)["--md-sys-color-primary"]).toBe("#ffb785");
    expect(primaryOf(SEEDS.work, false)).toBe("#07677f");
  });
  it("names every role and every marker", () => {
    const s = schemeFor("#336699", false);
    expect(Object.keys(s)).toHaveLength(36 + Object.keys(MARKERS).length * 3);
    expect(s["--sw-focus-container"]).toMatch(/^#[0-9a-f]{6}$/);
  });
});
