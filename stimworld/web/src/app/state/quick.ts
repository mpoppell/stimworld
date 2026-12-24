/* quick (state)
   For: the "Add a task" box: what's typed in it, whether a phone shows it, and adding the task.
   Remember: it isn't in `ui`, so typing doesn't draw the whole page again. */
import { useSyncExternalStore } from "react";
import { act } from "./api";
import { todayIso } from "./dates";
import { changed, S, ui } from "./store";
import { toast } from "./toast";
import type { Stream } from "./types";

/** The boxes that keys and buttons elsewhere put the cursor in. Each is set by the component that draws it. */
export const boxes: { add: HTMLInputElement | null; search: HTMLInputElement | null } = { add: null, search: null };

let quick = { text: "", open: false };
const listeners = new Set<() => void>();

export function setQuick(change: Partial<typeof quick>): void {
  quick = { ...quick, ...change };
  for (const draw of [...listeners]) draw();
}
export function useQuick() {
  return useSyncExternalStore((draw) => { listeners.add(draw); return () => { listeners.delete(draw); }; }, () => quick);
}

/** Home or Work for a new task: what's showing, or the one chosen beside the box when both are. */
export function quickContext(): string { return S.context.context === "both" ? ui.quickCtx : S.context.context; }

export function focusQuick(): void {
  if (!["today", "streams", "week"].includes(ui.view)) location.hash = "#/today";
  setQuick({ open: true });
  setTimeout(() => { window.scrollTo({ top: 0 }); boxes.add?.focus(); }, 0);
}
export function focusSearch(): void {
  ui.toolsOpen = true;  // so a phone shows the search box
  changed();
  setTimeout(() => boxes.search?.focus(), 0);
}

/** Put a stream's name in the box, ready for the task's. */
export function addInStream(stream: Pick<Stream, "key">): void {
  const tag = `#${stream.key}`;
  if (!quick.text.includes(tag)) setQuick({ text: `${quick.text.trim()} ${tag} `.trimStart() });
  focusQuick();
}

/** Add what's typed. On Today it's for today, unless it ends with a day. */
export async function addQuick(): Promise<void> {
  const text = quick.text.trim();
  if (!text) return;
  const saysWhen = /\b(today|tomorrow|tmrw?|mon|tue|wed|thu|fri|sat|sun)\w*\s*$/i.test(text);
  try {
    const { item } = await act("POST", "api/quick-add", { text, context: quickContext(), ...(ui.view === "today" && !saysWhen && { planned_day: todayIso() }) });
    setQuick({ text: "" });
    toast(`Added ${item.title}`);
  } catch { /* act said why */ }
}
