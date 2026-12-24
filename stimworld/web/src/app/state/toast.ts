/* toast (state)
   For: the short message at the bottom of the screen, such as "Completed", with an Undo or another button.
   Remember: only one shows at a time, and a new one replaces it. Errors stay longest. */
import { useSyncExternalStore } from "react";

export type Toast = { text: string; error?: boolean; undo?: boolean; action?: [text: string, run: () => void]; shown: boolean };

let current: Toast = { text: "", shown: false };
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function show(next: Toast): void {
  current = next;
  for (const draw of listeners) draw();
}

export function toast(text: string, options: Omit<Toast, "text" | "shown"> = {}): void {
  if (!text) return;
  clearTimeout(timer);
  timer = setTimeout(hideToast, options.error ? 7000 : options.undo || options.action ? 8000 : 3000);
  show({ text, ...options, shown: true });
}
export function hideToast(): void { show({ ...current, shown: false }); }
export function getToast(): Toast { return current; }
export function onToast(draw: () => void): () => void {
  listeners.add(draw);
  return () => { listeners.delete(draw); };
}
export function useToast(): Toast { return useSyncExternalStore(onToast, getToast); }
