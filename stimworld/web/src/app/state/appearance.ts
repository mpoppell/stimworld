/* appearance (state)
   For: text size, spacing and colours from Settings → Appearance, put on the page (--sw-text, --sw-space, and state/palette's sheet).
   Remember: they're kept with the account, so they come with the state; a copy in this browser, for this account only,
   is put on before the state arrives so the page doesn't jump. */
import { act } from "./api";
import { applyColours } from "./palette";
import { saved } from "./saved";
import type { Appearance } from "./types";

const COPY = "sw-appearance";
export const TEXT_SIZES = [{ value: "0.9", text: "Smaller" }, { value: "1", text: "Default" }, { value: "1.1", text: "Larger" }, { value: "1.25", text: "Largest" }];
export const SPACINGS = [{ value: "0.75", text: "Compact" }, { value: "1", text: "Comfortable" }, { value: "1.25", text: "Roomy" }];

/** Puts the text size and spacing on the page. */
export function applySizes(a: { text: number; space: number }): void {
  if (typeof document === "undefined") return;  // in unit tests there's no page
  const root = document.documentElement;
  root.style.setProperty("--sw-text", String(a.text));
  root.style.setProperty("--sw-space", String(a.space));
  root.dataset.text = String(a.text);
  root.dataset.space = String(a.space);
}

/** The copy this browser kept, only if it was for this account: another account's sizes never show, even for a moment. */
export function keptFor(kept: string | null, user: string | null): { text: number; space: number; colours?: Appearance["colours"]; same?: boolean } | null {
  try {
    const k = kept ? JSON.parse(kept) : null;
    if (!k || (k.user ?? null) !== user || typeof k.text !== "number" || typeof k.space !== "number") return null;
    return { text: k.text, space: k.space, ...(k.colours ? { colours: k.colours, same: Boolean(k.same) } : {}) };
  } catch { return null; }
}

/** Who's signed in to Home Assistant around Stimworld's page, before the state says, or null. */
function homeAssistantUser(): string | null {
  try { return (window.parent.document.querySelector("home-assistant") as any)?.hass?.user?.id ?? null; } catch { return null; }
}

/** Before the first state: this account's sizes from last time, when this browser can tell who it is. */
export function applyKept(): void {
  const user = homeAssistantUser();
  const kept = user ? keptFor(saved.get(COPY, ""), user) : null;
  if (kept) { applySizes(kept); applyColours(kept.colours, kept.same ?? false); }
}

/** Each new state: the account's own appearance, and a copy for next time. */
export function applyAppearance(a: Appearance | undefined, user: string | null): void {
  const sizes = { text: a?.text ?? 1, space: a?.space ?? 1 };
  applySizes(sizes);
  applyColours(a?.colours, a?.same ?? false);
  if (typeof document !== "undefined") saved.set(COPY, JSON.stringify({ user, ...sizes, colours: a?.colours, same: a?.same }));
}

/** Saves a change to the account's appearance. The sizes show at once; the state that comes back keeps them. */
/** A change to send: any of the parts, and any of the colours. */
export type AppearanceChange = Partial<Omit<Appearance, "colours">> & { colours?: Partial<Appearance["colours"]> };

export function setAppearance(change: AppearanceChange): Promise<unknown> {
  const root = document.documentElement.dataset;
  if (change.text !== undefined || change.space !== undefined) applySizes({ text: change.text ?? Number(root.text ?? 1), space: change.space ?? Number(root.space ?? 1) });
  return act("PUT", "api/appearance", change);
}
