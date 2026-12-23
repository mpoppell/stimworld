import { store, ui } from "./store.js";
import { $, el, icon } from "../atoms/dom.js";
import { render } from "../pages/render.js";


/* ================= theme: light, dark, or follow Home Assistant ================= */

function haIsDark() {
  try {
    if (window.parent === window) return null;
    const ha = window.parent.document.querySelector("home-assistant");
    const hass = ha && ha.hass;
    if (hass && hass.themes && typeof hass.themes.darkMode === "boolean") return hass.themes.darkMode;
    const bg = window.parent.getComputedStyle(window.parent.document.documentElement).getPropertyValue("--primary-background-color").trim();
    if (!bg) return null;
    const probe = el("span", { style: { color: bg, display: "none" } });
    document.body.append(probe);
    const [r, g, b] = (getComputedStyle(probe).color.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
    probe.remove();
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
  } catch { return null; }
}
function applyTheme() {
  let dark;
  if (ui.theme === "dark") dark = true;
  else if (ui.theme === "light") dark = false;
  else {
    const ha = haIsDark();
    dark = ha !== null ? ha : window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const b = $("#theme");
  b.replaceChildren(icon(dark ? "light_mode" : "dark_mode"));
  b.title = dark ? "Use light theme" : "Use dark theme";
  b.setAttribute("aria-label", b.title);
}
function setTheme(choice) {
  ui.theme = choice;
  store.set("sw.theme", choice);
  applyTheme();
  if (ui.view === "settings") render();
}

export { applyTheme, setTheme };
