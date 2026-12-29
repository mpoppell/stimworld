/* planning (state)
   For: planning a day in the Day view: the Schedule's hours with the task lists beside them, until Done. Also the task tapped to be given a time.
   Remember: it belongs to the Day page: the arrows keep it on for the next day, and going to any other page ends it (route calls endPlanningAway). */
import { todayIso } from "./dates";
import { dayPlan } from "./plan";
import { fillGaps, placeTask, savePlan, toFitIn } from "./planner";
import { changed, S, ui } from "./store";
import { hoursShown, showHours } from "./timegrid";
import { openDay } from "./week";

/** Plan a day: its page, with Hours on. `pick` is a task to give a time with a tap. */
export function startPlanning(day = todayIso(), pick: number | null = null): void {
  if (!ui.planning) ui.planning = { day, pick, hours: hoursShown() };  // how the Schedule was shown, to put back after
  else Object.assign(ui.planning, { day, pick });
  showHours(true);
  const here = ui.view === "today" && (ui.day ?? todayIso()) === day;
  if (!here) openDay(day);
  changed();
}

/** Planning ends: the Schedule goes back to List if that's how it was. */
function end(): void {
  if (ui.planning && !ui.planning.hours) showHours(false);
  ui.planning = null;
}

export function stopPlanning(): void {
  end();
  changed();
}

export const planningDay = (day: string): boolean => ui.planning?.day === day;

/** Tap a task to pick it, tap it again to put it back. */
export function pickToPlace(id: number | null): void {
  if (!ui.planning) return;
  ui.planning.pick = ui.planning.pick === id ? null : id;
  changed();
}

/** A tap on the hours while a task is picked gives it that time. Says whether it did. */
export function placePicked(day: string, minute: number): boolean {
  const item = S.items.find((i) => i.id === ui.planning?.pick);
  if (!item || !planningDay(day)) return false;
  ui.planning!.pick = null;
  placeTask(day, item, minute);
  return true;
}

/** The times Fill the gaps would give: the tasks meant for this day, in order, into its free gaps. */
export const toFill = (day: string) => fillGaps(dayPlan(day).gaps, toFitIn(day).meant);

export function fillDay(day: string): Promise<any> {
  const slots = toFill(day);
  return savePlan(day, slots, `Planned ${slots.length} task${slots.length === 1 ? "" : "s"}`);
}

export function clearDay(day: string): Promise<any> {
  return savePlan(day, dayPlan(day).tasks.filter((t) => t.item.status === "open").map((t) => ({ item: t.item.id, time: null })), "Plan cleared");
}

/** After the address changes: planning ends unless it's still that day's page. */
export function endPlanningAway(): void {
  if (!ui.planning) return;
  if (ui.view !== "today") end();
  else Object.assign(ui.planning, { day: ui.day ?? todayIso(), pick: null });  // another day on the Day page: Plan stays on, for that day
}
