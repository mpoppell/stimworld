import { describe, expect, it } from "vitest";
import { coloursCss } from "./palette";
import { schemeFor, SEEDS } from "./scheme";

const NONE = { home: null, work: null, both: null };
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const block = (css: string, theme: string, ctx: string) => css.match(new RegExp(`:root\\[data-theme="${theme}"\\]\\[data-context="${ctx}"\\] \\{([^}]*)\\}`))?.[1] ?? "";
const value = (text: string, name: string) => text.match(new RegExp(`${name}: (#[0-9a-f]{6});`))?.[1];

describe("your own colours", () => {
  it("write nothing when none are chosen, so theme.css shows", () => expect(coloursCss(NONE, false)).toBe(""));

  it("give a chosen colour its whole palette, light and dark, for that mode only", () => {
    const css = coloursCss({ ...NONE, home: "#336699" }, false);
    for (const theme of ["light", "dark"]) expect(value(block(css, theme, "home"), "--md-sys-color-primary")).toBe(schemeFor("#336699", theme === "dark")["--md-sys-color-primary"]);
    expect(block(css, "light", "work")).toBe("");
    expect(css).not.toContain('data-context="break"');  // a break keeps its quiet look
    expect(css).toContain(`--sw-home: ${schemeFor("#336699", false)["--md-sys-color-primary"]}`);
  });

  it("with the same colour everywhere, every mode looks like Both", () => {
    const css = coloursCss({ ...NONE, both: "#336699" }, true);
    const both = value(block(css, "light", "both"), "--md-sys-color-primary");
    for (const ctx of ["home", "work"]) expect(value(block(css, "light", ctx), "--md-sys-color-primary")).toBe(both);
    const plain = coloursCss(NONE, true);  // and with no colour chosen, Stimworld's own Both colour
    expect(value(block(plain, "light", "work"), "--md-sys-color-primary")).toBe(schemeFor(SEEDS.both, false)["--md-sys-color-primary"]);
  });

  it("stay readable even for a very light or very dark colour", () => {
    for (const seed of ["#ffeb3b", "#101010", "#ffffff"]) for (const dark of [false, true]) {
      const s = schemeFor(seed, dark);
      expect(contrast(s["--md-sys-color-primary"], s["--md-sys-color-on-primary"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(s["--md-sys-color-surface"], s["--md-sys-color-on-surface"])).toBeGreaterThanOrEqual(4.5);
      expect(new Set(["focus", "progress", "waiting", "watching", "ongoing", "high"].map((m) => s[`--sw-${m}`])).size).toBe(6);
    }
  });
});
