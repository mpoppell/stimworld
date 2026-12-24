/* edits (state)
   For: saving a task's own fields as they're edited: typing after a pause, everything else straight away.
   Remember: an edit is kept until the server has it, so nothing typed is lost when a save fails or something else changes meanwhile.
   Fields that belong to Asana wait for a button instead. Those are in state/to-send. */
import { api } from "./api";
import { changed, S, setState } from "./store";
import { toast } from "./toast";
import type { Dict, Item } from "./types";

const TYPED = ["title", "description", "link"], PAUSE_MS = 900;

type Edits = Partial<Item>;
const edits: Dict<Edits> = {};
const saves: Dict<{ timer?: ReturnType<typeof setTimeout>; busy?: boolean; again?: boolean; said?: string }> = {};
const savesOf = (id: number) => (saves[id] ??= {});
const itemNow = (id: number) => S.items.find((i) => i.id === id);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");

export const unsaved = (id: number) => Object.keys(edits[id] ?? {}).length > 0;
export function forgetEdits(id: number): void { delete edits[id]; delete saves[id]; }

/** What a field holds, with any edit that hasn't reached the server yet. */
export function valueOf<Field extends keyof Item>(item: Item, field: Field): Item[Field] {
  const mine = edits[item.id];
  return mine && field in mine ? mine[field] as Item[Field] : item[field];
}

export function edit(item: Item, changes: Edits): void {
  const mine = (edits[item.id] ??= {}), now = itemNow(item.id) ?? item;
  for (const [field, value] of Object.entries(changes) as [keyof Item, never][]) {
    if (same(value, now[field])) delete mine[field]; else mine[field] = value;
  }
  saveIn(item.id, Object.keys(changes).some((field) => TYPED.includes(field)) ? PAUSE_MS : 0);
}

/** Save what's waiting without the pause, as when they leave the field. */
export function saveNow(id: number): void {
  clearTimeout(savesOf(id).timer);
  if (unsaved(id)) save(id);
}

/** The words by the save button: what's happening, or how saving works. */
export function saveNote(item: Item): string {
  const said = saves[item.id]?.said;
  if (said) return said;
  return item.syncs?.some((s) => s.app === "Home Assistant") ? "Saves and syncs to Home Assistant as you edit" : "Saves as you edit";
}

function say(id: number, said?: string): void { savesOf(id).said = said; changed(); }

function saveIn(id: number, wait: number): void {
  const mine = savesOf(id);
  clearTimeout(mine.timer);
  if (unsaved(id)) mine.timer = setTimeout(() => save(id), wait);
  say(id, unsaved(id) ? "Unsaved changes" : undefined);
}

async function save(id: number): Promise<void> {
  const mine = savesOf(id), item = itemNow(id);
  if (mine.busy) { mine.again = true; return; }
  if (!unsaved(id) || !item) return;
  const sent = { ...edits[id] };
  if ("title" in sent && !sent.title?.trim()) {  // being retyped, so it can wait
    delete sent.title;
    if (!Object.keys(sent).length) { say(id, "Give the task a title"); return; }
  }
  const { primary_stream_id: primary, ...body } = sent;
  mine.busy = true;
  say(id, "Saving…");
  try {
    const data = await api("PATCH", `api/items/${id}`, {
      ...body,
      ...(primary !== undefined && { primary_stream: primary }),
      ...(sent.remind_at && { remind_at: `${sent.remind_at}:00` }),
      expected: Object.fromEntries((["title", "description"] as const).filter((f) => f in sent).map((f) => [f, item[f]])),
    });
    const left = edits[id] ?? {};  // anything typed while it was on its way is saved next
    for (const field of Object.keys(sent) as (keyof Item)[]) if (same(left[field], sent[field])) delete left[field];
    mine.busy = false;
    mine.said = unsaved(id) ? "Unsaved changes" : "Saved";
    if (data?.items) setState(data); else changed();
  } catch (err) {
    toast((err as Error).message, { error: true });
    mine.busy = false;
    say(id, "Not saved");  // the next edit tries again
    return;
  }
  if (mine.again || unsaved(id)) { mine.again = false; saveIn(id, 0); }
}
