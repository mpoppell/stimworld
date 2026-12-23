/* theme (state)
   For: light or dark: chosen here, or following Home Assistant, or else the device.
   Remember: index.html picks one before the first paint, so there's no flash. This then keeps it right. */
import { useSyncExternalStore } from "react";
import { saved } from "./saved";
import { changed, ui } from "./store";

const listeners = new Set<() => void>();

/** Whether Home Assistant, which holds Stimworld's page inside its own, is dark. Null when there's no telling. */
function homeAssistantIsDark(): boolean | null {
  try {
    if (window.parent === window) return null;
    const ha = window.parent.document.querySelector("home-assistant") as any;
    if (typeof ha?.hass?.themes?.darkMode === "boolean") return ha.hass.themes.darkMode;
    const background = window.parent.getComputedStyle(window.parent.document.documentElement).getPropertyValue("--primary-background-color").trim();
    if (!background) return null;
    // the browser turns any way of writing a colour into red, green and blue
    const probe = Object.assign(document.createElement("span"), { hidden: true });
    probe.style.color = background;
    document.body.append(probe);
    const [r, g, b] = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? [255, 255, 255]).map(Number);
    probe.remove();
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
  } catch { return null; }
}

export function isDark(): boolean { return document.documentElement.dataset.theme === "dark"; }

export function applyTheme(): void {
  const dark = ui.theme === "auto" ? homeAssistantIsDark() ?? matchMedia("(prefers-color-scheme: dark)").matches : ui.theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  for (const draw of listeners) draw();
}

/** "auto", "light" or "dark". */
export function setTheme(choice: string): void {
  ui.theme = choice;
  saved.set("sw.theme", choice);
  applyTheme();
  changed();
}

export function onTheme(draw: () => void): () => void {
  listeners.add(draw);
  return () => { listeners.delete(draw); };
}
/** True when it's dark now, for a component. */
export function useIsDark(): boolean { return useSyncExternalStore(onTheme, isDark); }

/** Follow the device and Home Assistant from now on. */
export function followTheme(): void {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) applyTheme(); });
  setInterval(() => { if (ui.theme === "auto") applyTheme(); }, 10_000); // Home Assistant doesn't say when it switches
}
