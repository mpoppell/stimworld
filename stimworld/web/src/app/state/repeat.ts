/* repeat (state)
   For: a task's Repeat: its rule in a few words ("Every Tue, Thu"), the choices in its field, and the rule each choice makes from the task's day.
   Remember: the server keeps and checks the rule and makes the next task on completing; only tasks made in Stimworld (source "local") repeat. */
import { act } from "./api";
import { todayIso } from "./dates";
import type { Item } from "./types";

export type Repeat = { every: number; unit: "day" | "week" | "month" | "year"; on?: number[]; by?: "date" | "weekday"; day?: number; after_done?: boolean };
export type Preset = "never" | "daily" | "weekdays" | "weekly" | "monthly" | "yearly" | "custom";

export const PRESETS: [Preset, string][] = [["never", "Never"], ["daily", "Daily"], ["weekdays", "Weekdays"], ["weekly", "Weekly"],
  ["monthly", "Monthly"], ["yearly", "Yearly"], ["custom", "Custom"]];
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS = [0, 1, 2, 3, 4];
const UNITS = { day: ["day", "days"], week: ["week", "weeks"], month: ["month", "months"], year: ["year", "years"] };

const weekdayOf = (day: string) => (new Date(`${day}T12:00:00`).getDay() + 6) % 7;  // Monday 0
const same = (a?: number[], b?: number[]) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

/** "Every 2 weeks on Mon", "3 days after done", or "" for none. */
export function repeatText(rule: Repeat | null | undefined): string {
  if (!rule) return "";
  const [one, many] = UNITS[rule.unit], span = rule.every === 1 ? one : `${rule.every} ${many}`;
  if (rule.after_done) return `${span === one ? `1 ${one}` : span} after done`;
  if (rule.unit === "week" && rule.on?.length) {
    const days = same(rule.on, WEEKDAYS) ? "weekday" : rule.on.map((d) => DAYS[d]).join(", ");
    return rule.every === 1 ? `Every ${days}` : `Every ${span} on ${days}`;
  }
  return `Every ${span}${rule.unit === "month" && rule.by === "weekday" ? ", same weekday" : ""}`;
}

/** The rule a choice makes, from the task's day (its planned day, else today). */
export function ruleFor(preset: Preset, day: string = todayIso()): Repeat | null {
  const date = Number(day.slice(8, 10));
  if (preset === "daily") return { every: 1, unit: "day" };
  if (preset === "weekdays") return { every: 1, unit: "week", on: WEEKDAYS };
  if (preset === "weekly") return { every: 1, unit: "week", on: [weekdayOf(day)] };
  if (preset === "monthly") return { every: 1, unit: "month", day: date };
  if (preset === "yearly") return { every: 1, unit: "year", day: date };
  return null;
}

/** Which choice a rule is, or "custom". */
export function presetOf(rule: Repeat | null | undefined): Preset {
  if (!rule) return "never";
  if (rule.every !== 1 || rule.after_done || rule.by === "weekday") return "custom";
  if (rule.unit === "day") return "daily";
  if (rule.unit === "week") return same(rule.on, WEEKDAYS) ? "weekdays" : (rule.on?.length ?? 0) <= 1 ? "weekly" : "custom";
  return rule.unit === "month" ? "monthly" : "yearly";
}

export const canRepeat = (item: Item) => item.source === "local";
export const setRepeat = (item: Item, repeat: Repeat | null) =>
  act("PATCH", `api/items/${item.id}`, { repeat }, repeat ? `${item.title} repeats ${repeatText(repeat).replace(/^E/, "e")}` : `${item.title} doesn't repeat now`);
