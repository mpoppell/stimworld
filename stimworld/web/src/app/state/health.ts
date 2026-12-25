/* health (state)
   For: reading Health's data: lengths of sleep, last night, the week's average, how low a medicine's supply is, and the requests that change it.
   Remember: a night is named by the morning you woke up. Health is only ever sent to Everything accounts. */
import { S } from "./store";
import type { Health, Medicine, MedicineChange, Night } from "./types";

export function health(): Health | null {
  return S?.health ?? null;
}

/** 449 → "7 h 29 min". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

export function lastNight(nights: Night[]): Night | null {
  return nights.reduce<Night | null>((best, n) => (!best || n.night > best.night ? n : best), null);
}

export function average(nights: Night[]): number {
  return nights.length ? Math.round(nights.reduce((a, n) => a + n.asleep_min, 0) / nights.length) : 0;
}

/** How many minutes short of the goal the last 7 nights are, together (0 when it's met). */
export function weekShort(nights: Night[], goal: number): number {
  const week = [...nights].sort((a, b) => b.night.localeCompare(a.night)).slice(0, 7);
  return Math.max(0, week.reduce((a, n) => a + goal - n.asleep_min, 0));
}

export type SupplyTone = "calm" | "low" | "urgent";

/** Calm with plenty left (or untracked), low under a fortnight, urgent under 5 days. */
export function supplyTone(daysLeft: number | null): SupplyTone {
  if (daysLeft == null || daysLeft >= 14) return "calm";
  return daysLeft < 5 ? "urgent" : "low";
}

export function dayLetter(night: string): string {
  return new Date(`${night}T12:00:00`).toLocaleDateString("en-AU", { weekday: "narrow" });
}

export function timeText(iso: string | null): string {
  return iso ? new Date(iso).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }).replace(" ", "").toLowerCase() : "";
}

export function dateText(day: string | null): string {
  return day ? new Date(`${day}T12:00:00`).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "";
}

/** One day's side-by-side check: Stimworld's planned doses against Wellbeing's. */
export type CompareDay = { compared: number; differences: string[]; skipped: string[]; runs?: number; at?: string };

/** The side-by-side week for Settings: how many days matched, and a line for each day, newest first. */
export function sideBySide(days: Record<string, CompareDay>) {
  const lines = Object.entries(days).sort(([a], [b]) => b.localeCompare(a)).map(([day, d]) => ({
    day,
    text: d.differences.length ? `${d.differences.length} difference${d.differences.length === 1 ? "" : "s"}` : `All ${d.compared} dose${d.compared === 1 ? "" : "s"} matched`,
    details: [...d.differences, ...d.skipped.map((s) => `Not compared: ${s}`)],
  }));
  return { matched: lines.filter((l) => l.text.startsWith("All")).length, total: lines.length, lines };
}

/** Health can change only once Stimworld has the log; until then health.db is a copy of Wellbeing's. */
export function canChange(h: Health | null | undefined): boolean {
  return h?.owner === "stimworld";
}

/** The request that saves one change from the medicine sheet. */
export function medicineRequest(m: Medicine, change: MedicineChange): [method: string, path: string, body: unknown] {
  const at = `/api/health/medicines/${m.id}`;
  if (change.part === "medicine") return ["PUT", at, change.changes];
  if (change.part === "supply") return ["PUT", `${at}/supply`, change.changes];
  const { enabled, ...settings } = change.changes;
  return ["PUT", `${at}/schedule`, { enabled: enabled ?? m.details.schedule.enabled, settings }];
}

/** "09:00, 20:00" from what was typed, in order, or null when one isn't a time. */
export function timesFrom(text: string): string[] | null {
  const times = text.split(/[,\s]+/).filter(Boolean).map((t) => t.padStart(5, "0"));
  return times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) ? [...new Set(times)].sort() : null;
}
