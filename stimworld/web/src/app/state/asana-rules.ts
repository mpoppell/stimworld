/* asana-rules (state)
   For: the Asana fields that decide what you work on: how each one sorts, and which of its values come in or stay out.
   Remember: their order matters. The first sorts, and the next settles ties. */
import type { Dict } from "./types";

export type FieldValue = { name: string; count: number; in?: number };
/** A custom field found on your open Asana tasks. */
export type AsanaField = { name: string; type: string; used: number; can_decide: boolean; min: number | null; max: number | null; values: FieldValue[] };
export type FieldRule = {
  field: string; on: boolean; sort: "high" | "low" | "first" | "last" | "none"; at_least: number | null; at_most: number | null;
  bring: string[]; leave: string[]; markers: Dict<string>;
};
/** Whether a value always comes in, never does, or is left to the other rules. */
export type Bring = "in" | "" | "out";

export const MARKER_NAMES: [marker: string, text: string][] = [["", "Nothing"], ["in_progress", "In progress"], ["waiting", "Waiting"], ["watching", "Watching"], ["ongoing", "Ongoing"]];
export const TYPE_NAMES: Dict<string> = { number: "number", enum: "dropdown", multi_enum: "multi-select" };
const SORT_NUMBER: [string, string][] = [["high", "Higher first"], ["low", "Lower first"], ["none", "Don't sort by it"]];
const SORT_DROPDOWN: [string, string][] = [["first", "In Asana's order"], ["last", "Reversed"], ["none", "Don't sort by it"]];

export const newRule = (f: AsanaField): FieldRule => ({ field: f.name, on: true, sort: f.type === "number" ? "high" : "none", at_least: null, at_most: null, bring: [], leave: [], markers: {} });
/** Whether it's a number, going by the rule when the field isn't on any open task now. */
export const isNumber = (r: FieldRule, f?: AsanaField) => (f ? f.type === "number" : r.at_least !== null || r.at_most !== null || r.sort === "high" || r.sort === "low");
export const sortsFor = (r: FieldRule, f?: AsanaField) => (isNumber(r, f) ? SORT_NUMBER : SORT_DROPDOWN);

/** Its place among the ones that sort: "1st", "then 2", or nothing. */
export function placeOf(rules: FieldRule[], r: FieldRule): string {
  const at = rules.filter((x) => x.on && x.sort !== "none").indexOf(r);
  return at < 0 ? "" : at === 0 ? "1st" : `then ${at + 1}`;
}
export const bringOf = (r: FieldRule, value: string): Bring => (r.bring.includes(value) ? "in" : r.leave.includes(value) ? "out" : "");
export function setBring(r: FieldRule, value: string, to: Bring): Partial<FieldRule> {
  const without = (list: string[]) => list.filter((x) => x !== value);
  return { bring: to === "in" ? [...without(r.bring), value] : without(r.bring), leave: to === "out" ? [...without(r.leave), value] : without(r.leave) };
}
export function setMarker(r: FieldRule, value: string, marker: string): Partial<FieldRule> {
  const { [value]: _, ...rest } = r.markers;
  return { markers: marker ? { ...rest, [value]: marker } : rest };
}
/** What's been chosen for its values, in a line. */
export function ruleSummary(r: FieldRule): string {
  const names = (list: string[]) => (list.length > 4 ? `${list.slice(0, 4).join(", ")} and ${list.length - 4} more` : list.join(", "));
  const marks = Object.keys(r.markers).length;
  return [r.bring.length && `Always: ${names(r.bring)}`, r.leave.length && `Never: ${names(r.leave)}`, marks && `Markers: ${marks}`].filter(Boolean).join(". ")
    || "Sorting only: no values chosen.";
}
/** A list with one thing moved to another place. */
export function moved<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}
