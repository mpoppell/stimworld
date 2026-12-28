/* sheet (state)
   For: opening and closing the sheet at the side, which shows one task, or one place or thing.
   Remember: leaving a task saves it, and asks first when something still waits to be sent to another app. */
import { saveNow } from "./edits";
import { seen } from "./inbox";
import { changed, S, ui } from "./store";
import { forgetWaiting, waitingFor } from "./to-send";

/** Whether it's all right to leave the open task. */
function leave(): boolean {
  const id = ui.openId;
  if (!id) return true;
  const apps = waitingFor(id);
  if (apps.length && !confirm(`Leave without syncing your changes to ${apps.join(" and ")}?`)) return false;
  forgetWaiting(id);
  saveNow(id);
  return true;
}
function show(task: number | null, thing: number | null): void {
  ui.openId = task;
  ui.openThingId = thing;
  if (!task && !thing) { ui.sheetFull = false; ui.arranging = false; } // closing the sheet drops an unsaved arrangement too
  changed();
}
export function openTask(id: number): void {
  if (ui.openId !== id && !leave()) return;
  show(id, null);
  seen(S.items.find((i) => i.id === id));  // an inbox task, opened, is seen
}
export function openThing(id: number): void { if (leave()) show(null, id); }
export function closeSheet(): void { if (leave()) show(null, null); }
/** On a phone, all of the screen or part of it. */
export function setSheetFull(full: boolean): void { if (Boolean(ui.sheetFull) !== full) { ui.sheetFull = full; changed(); } }
