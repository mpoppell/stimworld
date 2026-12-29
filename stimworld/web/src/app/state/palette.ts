/* palette (state)
   For: your own colours from Settings → Appearance, as a style sheet laid over theme.css: a whole palette, light and dark,
   for each mode you chose a colour for. With Same colour everywhere, every mode looks like Both.
   Remember: built with the same recipe as theme.css (state/scheme). A pomodoro break keeps its quiet look. */
import type { Appearance } from "./types";
import { primaryOf, schemeFor, SEEDS } from "./scheme";

const MODES = ["home", "work", "both"] as const;
const SHEET = "sw-colours";

/** The style sheet for these colours, or "" when there's nothing to lay over theme.css. */
export function coloursCss(colours: Appearance["colours"], same: boolean): string {
  const seedFor = (mode: (typeof MODES)[number]) => (same ? colours.both ?? SEEDS.both : colours[mode]);
  let css = "";
  for (const mode of MODES) {
    const seed = seedFor(mode);
    if (!seed) continue;
    for (const dark of [false, true]) {
      const lines = Object.entries(schemeFor(seed, dark)).map(([name, hex]) => `  ${name}: ${hex};`).join("\n");
      css += `:root[data-theme="${dark ? "dark" : "light"}"][data-context="${mode}"] {\n${lines}\n}\n`;
    }
  }
  if (colours.home || colours.work) {  // the Home and Work colours shown everywhere, as on stream group markers
    for (const dark of [false, true]) {
      const home = primaryOf(colours.home ?? SEEDS.home, dark), work = primaryOf(colours.work ?? SEEDS.work, dark);
      css += `:root[data-theme="${dark ? "dark" : "light"}"] {\n  --sw-home: ${home};\n  --sw-work: ${work};\n}\n`;
    }
  }
  return css;
}

let shown = "";

/** Lays the sheet over theme.css, last in the page's head so it wins. */
export function applyColours(colours: Appearance["colours"] | undefined, same: boolean): void {
  if (typeof document === "undefined") return;  // in unit tests there's no page
  const css = coloursCss(colours ?? { home: null, work: null, both: null }, same);
  if (css === shown) return;
  shown = css;
  let sheet = document.getElementById(SHEET);
  if (!css) { sheet?.remove(); return; }
  if (!sheet) sheet = Object.assign(document.createElement("style"), { id: SHEET });
  sheet.textContent = css;
  document.head.append(sheet);
}
