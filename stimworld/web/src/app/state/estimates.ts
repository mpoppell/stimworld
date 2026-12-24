/* estimates (state)
   For: times of day as minutes since midnight, and how long a task should take.
   Remember: an estimate set here wins over Asana's, and with neither it's a guess of half an hour. */
import { timeOfDay } from "./dates";
import type { Item } from "./types";

const GUESS = 30;

/** "09:30" as 570. */
export function minuteOf(hhmm: string): number { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }
/** 570 as "09:30". */
export function hhmmOf(m: number): string { return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
/** 570 as "9:30 am". */
export function timeLabel(m: number): string { return timeOfDay(new Date(2000, 0, 1, Math.floor(m / 60), m % 60)); }

export type Estimate = { m: number; from: string; guess?: boolean };

export function estimateOf(item: Pick<Item, "estimate" | "source_estimate" | "source_estimate_from">): Estimate {
  if (item.estimate) return { m: item.estimate, from: "set here" };
  if (item.source_estimate) return { m: item.source_estimate, from: `from ${item.source_estimate_from || "Asana"}` };
  return { m: GUESS, from: "a guess", guess: true };
}
