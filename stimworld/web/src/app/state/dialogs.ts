/* dialogs (state)
   For: opening and closing the window over the page. Only one is open at a time, so opening another replaces it.
   Remember: to add one, name it here with what it needs, and say what draws it in organisms/Dialogs. */
import type { DayEvent } from "./agenda";
import { revealThing } from "./blueprint";
import type { End } from "./connect";
import { todayIso } from "./dates";
import { changed, ui } from "./store";
import { closeSheet, openTask } from "./sheet";
import type { Item, Thing } from "./types";

export type DialogProps = {
  palette: object;
  /** `then` runs with the server's answer once they're connected. */
  connect: { from: End; choice?: string; then?: (answer: any) => void };
  /** Two tasks held together: how are they connected? */
  pair: { item: Item; other: Item };
  when: { item: Item };
  /** `pick` is a task waiting for a time. */
  planner: { day: string; pick?: number };
  meeting: { id: number };
  event: { event: DayEvent };
  "thing-connect": { thing: Thing };
  "add-thing": { inside?: number; kind?: string };
  /** `at` is the step to start at, from 0. */
  "gmail-setup": { at?: number };
  "asana-setup": { at?: number };
  "outlook-options": object;
  /** Which table: the Blueprint's unless said. */
  "table-fields": { table?: "blueprint" | "tasks" };
  /** Which template to start on. */
  "use-template": { id?: string };
  /** On a phone: one field of a thing in the Blueprint's table, by the column's key. */
  "cell-card": { thing: number; column: string };
  /** One field of a task in the table of tasks, by the column's key. */
  "task-card": { task: number; column: string };
  rules: object;
  outline: { from: Pick<End, "kind" | "id"> };
};
export type DialogName = keyof DialogProps;

let opened = 0;

export function openDialog<Name extends DialogName>(name: Name, props: DialogProps[Name]): void {
  opened += 1;
  ui.dialog = { name, props, number: opened };
  changed();
}
export function closeDialog(): void { ui.dialog = null; changed(); }
/** Close the window once `work` is done and give its answer, or null if another window has opened since. */
export async function closeAfter<T>(work: Promise<T>): Promise<T | null> {
  const here = ui.dialog, answer = await work;
  if (ui.dialog !== here) return null;
  closeDialog();
  return answer;
}
export const openPlanner = (day = todayIso(), pick?: number) => openDialog("planner", { day, pick });

/** Leave the window for a task, thing, meeting or medicine named in it. */
export function openEnd(end: Pick<End, "kind" | "id">): void {
  if (end.kind === "meeting") { openDialog("meeting", { id: end.id }); return; }
  if (end.kind === "medicine") { closeDialog(); closeSheet(); location.hash = `#/health/medicine/${end.id}`; return; }
  closeDialog();
  if (end.kind === "task") openTask(end.id); else revealThing(end.id);
}
export { revealThing };
