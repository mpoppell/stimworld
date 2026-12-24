/* planner (state)
   For: giving a day's tasks a time: which to offer, filling the gaps between meetings, and saving it.
   Remember: how long a task takes comes from its estimate, and one without counts as half an hour (see estimates). */
import { act } from "./api";
import { dueDay } from "./dates";
import { estimateOf, hhmmOf, timeLabel } from "./estimates";
import { inContext } from "./filters";
import type { DayPlan } from "./plan";
import { S } from "./store";
import type { Item } from "./types";

type Slot = { item: number; time: string | null };

/** The tasks without a time: those meant for that day (planned, carried over, in focus or due by then), and the rest. */
export function toFitIn(day: string): { meant: Item[]; rest: Item[] } {
  const open = S.items.filter((i) => i.status === "open" && inContext(i) && !(i.planned_day === day && i.planned_time));
  const isMeant = (i: Item) => Boolean((i.planned_day && i.planned_day <= day) || i.focus || (i.due && dueDay(i.due)! <= day));
  return { meant: open.filter(isMeant), rest: open.filter((i) => !isMeant(i)) };
}

/** Put each task in the first gap it fits, in order. Those that fit nowhere are left out. */
export function fillGaps(gaps: DayPlan["gaps"], tasks: Item[]): Slot[] {
  const left = gaps.map(([from, to]) => ({ from: Math.ceil(from / 5) * 5, to }));
  return tasks.flatMap((item) => {
    const { m } = estimateOf(item), gap = left.find(({ from, to }) => to - from >= m);
    if (!gap) return [];
    const slot = { item: item.id, time: hhmmOf(gap.from) };
    gap.from += m;
    return [slot];
  });
}

export function savePlan(day: string, slots: Slot[], said: string): Promise<any> { return act("POST", "api/plan", { day, slots }, said); }
/** Give a task a time, in minutes since midnight, or take it off with null. */
export function placeTask(day: string, item: Item, minute: number | null): Promise<any> {
  const said = minute === null ? `${item.title}: time taken off` : `${item.title} at ${timeLabel(minute)}`;
  return savePlan(day, [{ item: item.id, time: minute === null ? null : hhmmOf(minute) }], said);
}
