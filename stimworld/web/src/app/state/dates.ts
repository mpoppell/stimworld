/* dates (state)
   For: today, days and lengths of time, in words.
   Remember: use now() and todayIso(), never the device's own clock. They follow the server, which follows Home Assistant's time zone. */
import { S, skew } from "./store";

const DAY = 86_400_000;

export function now(): Date { return new Date(Date.now() + skew); }
export function todayIso(): string { return S ? S.today : new Date().toISOString().slice(0, 10); }

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "Today", "Tomorrow", "Thursday", or "Fri, 25 Dec" when it's further away. */
export function dayName(iso: string | null | undefined): string {
  if (!iso) return "";
  const today = todayIso();
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tomorrow";
  if (iso === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${iso}T12:00:00`);
  const near = Math.abs((d.getTime() - new Date(`${today}T12:00:00`).getTime()) / DAY) < 6;
  return d.toLocaleDateString(undefined, near ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" });
}

/** "4:05", or "1:04:05". */
export function clock(seconds: number): string {
  const all = Math.max(0, Math.round(seconds));
  const h = Math.floor(all / 3600), m = Math.floor((all % 3600) / 60), s = all % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** "10 min" or "1 h 30 min", and nothing for under a minute. */
export function duration(seconds: number | null | undefined): string {
  if (!seconds || seconds < 60) return "";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim();
}

/** "just now", "5 min ago", "3 d ago", or the date after a month. */
export function ago(iso: string | null | undefined): string {
  if (!iso) return "";
  const mins = Math.round((now().getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
}

/** "Untouched 3 weeks", for a task nobody has changed in two weeks or more. */
export function untouched(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const days = (now().getTime() - new Date(iso).getTime()) / DAY;
  if (days < 14) return null;
  return days < 60 ? `Untouched ${Math.floor(days / 7)} weeks` : `Untouched ${Math.floor(days / 30)} months`;
}

/** The day something is due here: a time kept in UTC, as Asana's are, can fall on tomorrow. */
export function dueDay(due: string | null | undefined): string | null {
  if (!due) return null;
  if (due.length <= 10) return due;
  const t = new Date(due);
  return Number.isNaN(t.getTime()) ? due.slice(0, 10) : t.toLocaleDateString("en-CA");
}

/** "Today 8am" when it's due at a time, "Friday" when it's due on a day. */
export function dueText(due: string): string {
  const day = dayName(dueDay(due));
  const t = new Date(due);
  if (due.length <= 10 || /T00:00(:00)?/.test(due) || Number.isNaN(t.getTime())) return day;
  const time = t.toLocaleTimeString([], { hour: "numeric", minute: t.getMinutes() ? "2-digit" : undefined });
  return `${day} ${time.replace(/\s/g, "").toLowerCase()}`;
}

/** "9:30 am", the way this device writes times. */
export function timeOfDay(d: Date): string { return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
/** "24 Dec". */
export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
/** A number of minutes as "45 min", "2 h" or "1 h 30 min". */
export function minutes(n: number): string {
  if (n < 60) return `${n} min`;
  return n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n / 60} h`;
}
/** The Monday of the week a day is in. */
export function mondayOf(iso: string): string { return addDays(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7)); }
/** A day written out, "Thursday 24 December", or only its short name, "Thu". */
export function longDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}
export function weekday(iso: string, length: "short" | "narrow" = "short"): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: length });
}

/** Whether `text` is a real day, such as 2026-12-24. */
export const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(`${text}T12:00:00`));
