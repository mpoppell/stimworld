/* store (state)
   For: the one copy of the data from the server (S) and of what's chosen on screen (ui), and telling the screen when they change.
   Remember: after changing ui, call changed(). Only setState replaces S. In a component, read both with useStore().
   A change shown before it's saved is held with holdItem, so fresh data doesn't undo it on screen. */
import { applyAppearance } from "./appearance";
import { useSyncExternalStore } from "react";
import { saved } from "./saved";
import { toast } from "./toast";
import type { Dict, Item, State } from "./types";

/** Everything from the server. Empty until the first answer arrives, and nothing is drawn before that. */
export let S = null as unknown as State;
/** How far the server's clock is ahead of this device's, in milliseconds. */
export let skew = 0;

/** What's chosen, open or half-typed on this screen. The parts not named here belong to one page or window each. */
export const ui: {
  view: string;
  filter: string; search: string; sort: string; theme: string; quickCtx: string;
  openId: number | null;
  medicine?: number | null;           // the medicine whose sheet Health shows, from #/health/medicine/3
  drafts: Dict<Dict<unknown>>;        // task id, then the fields typed but not saved yet
  dragging?: unknown; renderPending?: boolean;
  planning?: { day: string; pick: number | null; hours?: boolean } | null;  // the day being planned in the Day view, and the task tapped to place (state/planning)
} & Dict<any> = {
  openRefs: new Set(),                // someone else's Asana tasks opened up in a task's connections
  view: "today",
  openId: null,
  drafts: {},
  quickCtx: saved.get("sw.quickCtx", "home"),
  filter: "all",
  search: "",
  showAll: {},
  openCards: new Set(),               // Settings cards you have open
  theme: saved.get("sw.theme", "auto"), // auto (Home Assistant, else the system), light or dark
  sort: saved.get("sw.sort", "mine"),   // mine (your order), score, updated or due
  asana: { draft: {}, preview: null, loading: false },
};

const listeners = new Set<() => void>();
let version = 0;

/** Call `draw` after every change. Returns a way to stop. */
export function onChange(draw: () => void): () => void {
  listeners.add(draw);
  return () => { listeners.delete(draw); };
}

const putBack: (() => void)[] = [];
/** Run something just before the next draw, such as putting a dragged row back where React left it. */
export function beforeNextDraw(run: () => void): void { putBack.push(run); }

/** Say that S or ui changed. While something is being dragged, drawing waits, so what's in hand stays there. */
export function changed(): void {
  if (!S) return;
  ui.renderPending = Boolean(ui.dragging);
  if (ui.renderPending) return;
  for (const run of putBack.splice(0).reverse()) run();  // last one first: each was noted beside what was there at the time
  version += 1;
  for (const draw of [...listeners]) draw();
}

/** Changes shown before they're saved, laid over any fresh data until then: the newest for each task wins. */
const held: { id: number; change: Partial<Item> }[] = [];
const layHeld = () => {
  for (const h of held) {
    const shown = S?.items?.find((i) => i.id === h.id);
    if (shown) Object.assign(shown, h.change);
  }
};
/** Show a change to a task at once and keep it through fresh data, until releaseItem says it's saved (or failed). */
export function holdItem(id: number, change: Partial<Item>): object {
  const h = { id, change };
  held.push(h);
  layHeld();
  changed();
  return h;
}
export function releaseItem(h: object): void {
  const n = held.indexOf(h as (typeof held)[number]);
  if (n >= 0) held.splice(n, 1);
}

export function setState(data: State & { message?: string; item?: unknown }): void {
  const { item: _item, message, ...fresh } = data;
  S = fresh;
  applyAppearance(S.appearance, S.viewer?.user_id ?? null);
  layHeld();
  skew = new Date(S.now).getTime() - Date.now();
  if (message) toast(message);
  changed();
}

/** The data and the screen's choices, for a component. It draws again whenever either changes. */
export function useStore() {
  useSyncExternalStore(onChange, () => version);
  return { S, ui };
}
