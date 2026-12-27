/* checklist (state)
   For: a task's checklist: how far along it is ("2 of 5"), and ticking, adding, rewording and removing steps.
   Remember: each change sends the whole list, which the server keeps with the task (not in Asana). A new step's id is made here. Ticking the last step offers to complete the task. */
import { act } from "./api";
import { holdItem, releaseItem } from "./store";
import { completeTask } from "./tasks";
import { toast } from "./toast";
import type { Item } from "./types";

export type Step = { id: string; text: string; done: boolean };

const stepsOf = (item: Item): Step[] => item.checklist ?? [];
/** A step's id, made here so a step can be ticked before it's saved. The server keeps it. */
const newId = () => Math.random().toString(16).slice(2, 10);
/** Show the change at once and keep it on screen through any fresh data, then save it; the server's answer replaces it. */
async function save(item: Item, checklist: Step[]): Promise<unknown> {
  const held = holdItem(item.id, { checklist });
  try {
    return await act("PATCH", `api/items/${item.id}`, { checklist });
  } finally {
    releaseItem(held);
  }
}

/** "2 of 5", or "" with no steps. */
export function checklistText(item: Item): string {
  const steps = stepsOf(item);
  return steps.length ? `${steps.filter((s) => s.done).length} of ${steps.length}` : "";
}

export async function tickStep(item: Item, id: string): Promise<void> {
  const steps = stepsOf(item).map((s) => (s.id === id ? { ...s, done: !s.done } : s));
  await save(item, steps);
  const ticked = steps.find((s) => s.id === id)?.done;
  if (ticked && item.status === "open" && steps.every((s) => s.done)) {
    toast("Every step is done", { action: ["Complete it", () => completeTask(item)] });
  }
}

export function addStep(item: Item, text: string): Promise<unknown> {
  const words = text.trim();
  return words ? save(item, [...stepsOf(item), { id: newId(), text: words, done: false }]) : Promise.resolve();
}

export const rewordStep = (item: Item, id: string, text: string) => save(item, stepsOf(item).map((s) => (s.id === id ? { ...s, text } : s)));
export const removeStep = (item: Item, id: string) => save(item, stepsOf(item).filter((s) => s.id !== id));
