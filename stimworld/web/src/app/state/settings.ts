/* settings (state)
   For: changing Stimworld's settings, and the choices Home Assistant has for them: phones, calendars, people and lists.
   Remember: the settings themselves are in S.settings. Every change saves by itself. */
import { act, api } from "./api";
import { DAYS, label } from "./names";
import { changed, S, ui } from "./store";
import type { Dict } from "./types";

type Entity = { entity_id: string; name: string };
export type HaOptions = { todo: Entity[]; notify: string[]; browsers: Entity[]; person: Entity[]; calendar: Entity[]; zones: string[]; speaker: Entity[]; tts: Entity[] };

export const saveSettings = (changes: Dict<unknown>, message = "Saved"): Promise<any> => act("PATCH", "api/settings", changes, message);

const NONE: HaOptions = { todo: [], notify: [], browsers: [], person: [], calendar: [], zones: [], speaker: [], tts: [] };
let options: HaOptions | null = null, asking = false;
/** What Home Assistant has to choose from, and whether it has said yet. It's asked once. */
export function haOptions(): HaOptions & { ready: boolean } {
  if (!options && !asking) {
    asking = true;
    api("GET", "api/ha/options").catch(() => NONE).then((found) => { options = { ...NONE, ...found }; changed(); });
  }
  return { ...(options ?? NONE), ready: options !== null };
}

/** Where Health reminders can go, split into phones (named by their notify service, "mobile_app_s26u", as Wellbeing names them,
    with any chosen one Home Assistant no longer lists) and browsers (named by their notify entity, "notify.work_laptop"). */
export function whereRemindersGo(ha: Pick<HaOptions, "notify" | "browsers">, devices: string[]): { phones: string[]; browsers: Entity[] } {
  const browserIds = new Set(ha.browsers.map((b) => b.entity_id));
  const phones = [...new Set([...ha.notify.filter((n) => !browserIds.has(n)).map((n) => n.replace(/^notify\./, "")), ...devices])];
  return { phones: phones.filter((d) => !browserIds.has(d)), browsers: ha.browsers };
}

/** Who Stimworld's own notifications reach: the browsers not switched off, and the phones chosen. */
export function whoGetsNotifications(browsers: Entity[], settings: Dict<any>): { browsers: string[]; phones: string[] } {
  const off: string[] = settings.notify_browsers_off ?? [];
  return { browsers: browsers.map((b) => b.entity_id).filter((b) => !off.includes(b)), phones: [...(settings.notify_targets ?? [])] };
}

/** "notify.mobile_app_my_phone" as people say it: "My Phone". */
export const phoneName = (service: string) => service.replace("notify.mobile_app_", "").replace("notify.", "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** Work days as people say them: "Mon to Fri", or "Mon, Wed and Fri". */
export function dayRange(days: number[]): string {
  const d = [...days].sort((a, b) => a - b), names = d.map((day) => DAYS[day]);
  if (!d.length) return "no days";
  if (d.length > 2 && d.every((day, n) => n === 0 || day === d[n - 1] + 1)) return `${names[0]} to ${names.at(-1)}`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
}

/** A list with one thing put in, or taken out if it was there. */
export const toggled = <T>(list: T[], one: T): T[] => (list.includes(one) ? list.filter((x) => x !== one) : [...list, one]);

export type SelectOption = [value: string, text: string];
export const entityOptions = (list: Entity[], none?: string): SelectOption[] => [...(none ? [["", none] as SelectOption] : []), ...list.map((e): SelectOption => [e.entity_id, `${e.name} (${e.entity_id})`])];
/** The streams a task could go to, each with its side unless they're all from one. */
export function streamOptions(context?: string): SelectOption[] {
  return S.streams.filter((s) => !s.archived && (!context || s.context === context)).map((s) => [s.key, context ? s.name : `${s.name} (${label(s.context)})`]);
}

export type CardName = "accounts" | "health" | "health-reminders" | "connections" | "appearance" | "home-work" | "calendars" | "pomodoro" | "notifications" | "email" | "asana" | "streams" | "templates" | "more";
export const cardId = (name: CardName) => `card-${name}`;
export function toggleCard(name: CardName): void {
  if (!ui.openCards.delete(name)) ui.openCards.add(name);
  changed();
}
/** Go to a card in Settings, open it, and light it up for a moment. */
export function showCard(name: CardName): void {
  ui.openCards.add(name);
  if (ui.view === "settings") changed(); else location.hash = "#/settings";
  setTimeout(() => {
    const card = document.getElementById(cardId(name));
    card?.scrollIntoView({ behavior: "smooth", block: "start" });
    card?.animate([{ outline: "2px solid var(--md-sys-color-primary)", outlineOffset: "2px" }, { outline: "2px solid transparent", outlineOffset: "2px" }], { duration: 1600, easing: "ease-in" });
  }, 80);
}

/** Hours you can work each day, Monday first: the week's replay weighs your time and next week's plans against it. */
export const CAPACITY = [7.6, 7.6, 7.6, 7.6, 7.6, 0, 0];
export function withCapacity(hours: number[] | undefined, day: number, value: string): number[] {
  const next = [...(hours ?? CAPACITY)];
  next[day] = Math.max(0, Math.min(24, Number(value) || 0));
  return next;
}
export const capacityLine = (hours: number[] | undefined) => `${Math.round((hours ?? CAPACITY).reduce((a, b) => a + b, 0) * 10) / 10}h a week`;
