/* to-send (state)
   For: edits to a task's fields that belong to another app, such as Asana's notes, which wait until you press Sync.
   Remember: these are the only edits that can be lost by leaving a task, so leaving asks first. */
import { act } from "./api";
import { saveNow } from "./edits";
import { changed } from "./store";
import { toast } from "./toast";
import type { Dict, Item } from "./types";

/** The title's name among the fields of an app. */
export const TITLE = "__title__";

type Waiting = { app: string; name: string; text: string };
const waiting: Dict<Dict<Waiting>> = {};  // task id, then "Asana:Notes"
const sent: Dict<number> = {};
const unique = (apps: string[]) => [...new Set(apps)];

/** The apps that take this task's edits only when asked. */
export const sendsTo = (item: Item) => unique((item.syncs ?? []).filter((s) => s.how === "manual").map((s) => s.app));
/** The apps with something waiting to go. */
export const waitingFor = (id: number) => unique(Object.values(waiting[id] ?? {}).map((w) => w.app));
export const waitingText = (id: number, app: string, name: string): string | undefined => waiting[id]?.[`${app}:${name}`]?.text;
export function forgetWaiting(id: number): void { delete waiting[id]; }

/** How often this task's edits have gone, for starting afresh each time. */
export const timesSent = (id: number) => sent[id] ?? 0;

/** Hold an edit until it's sent. Typing the original back takes it off. */
export function holdEdit(item: Item, app: string, name: string, text: string, original: string): void {
  const mine = (waiting[item.id] ??= {}), key = `${app}:${name}`;
  if (text === original) delete mine[key]; else mine[key] = { app, name, text };
  changed();
}

export async function sendEdits(id: number): Promise<void> {
  saveNow(id);
  const apps = waitingFor(id);
  if (!apps.length) return;
  try {
    for (const [key, { app, name, text }] of Object.entries(waiting[id])) {
      if (app === "Asana" && name === TITLE) await act("POST", "api/asana/title", { item: id, title: text });
      else if (app === "Asana") await act("POST", "api/asana/notes", { item: id, name, text });
      delete waiting[id][key];
    }
    sent[id] = timesSent(id) + 1;
    toast(`Synced to ${apps.join(" and ")}`);
  } catch { /* act has said why, and what didn't go is kept */ }
  changed();
}
