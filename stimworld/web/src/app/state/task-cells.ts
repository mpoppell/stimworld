/* task-cells (state)
   For: one field of a task in the table: how it's changed, its choices, what's set now, and the change that saves it.
   Remember: a field that goes to another app only with "Sync to …" (an Asana task's title) is never changed in a cell: the task opens instead.
   Moving to another stream goes through state/drop, as dragging does. */
import { act } from "./api";
import { dropInto } from "./drop";
import { IMPORTANCE } from "./names";
import { S } from "./store";
import type { Option } from "./cells";
import type { Dict, Item } from "./types";

export type CellKind = "text" | "date" | "number" | "choice";
const KINDS: Dict<CellKind> = { title: "text", planned: "date", due: "date", estimate: "number", importance: "choice", streams: "choice" };

/** Whether a field only goes to another app with Sync to …. */
export const waitsForSync = (i: Item, field: string) => (i.syncs ?? []).some((s) => s.how === "manual" && s.fields.includes(field));

/** How a field is changed in a cell or its card, or null when it opens the task instead. */
export function taskCellKind(i: Item, key: string): CellKind | null {
  if (key === "title" && waitsForSync(i, "title")) return null;
  return KINDS[key] ?? null;
}

export function taskCellChoices(key: string): Option[] | null {
  if (key === "importance") return IMPORTANCE;
  if (key === "streams") return S.streams.filter((s) => !s.archived).map((s) => [String(s.id), s.name] as const);
  return null;
}

/** What's set now, as the value the field holds. */
export function taskCellValue(i: Item, key: string): string {
  switch (key) {
    case "title": return i.title;
    case "planned": return i.planned_day ?? "";
    case "due": return (i.due ?? "").slice(0, 10);
    case "estimate": return i.estimate === null || i.estimate === undefined ? "" : String(i.estimate);
    case "importance": return i.importance;
    case "streams": return String(i.primary_stream_id ?? "");
    default: return "";
  }
}

/** The change to send for a new value. Not for streams, which move through state/drop. */
export function taskCellChange(key: string, value: string): Dict<unknown> {
  switch (key) {
    case "planned": return value ? { planned_day: value } : { planned_day: null, planned_week: null };
    case "due": return { due: value || null };
    case "estimate": return { estimate: value === "" ? null : Number(value) };
    case "importance": return { importance: value };
    default: return { [key]: value };
  }
}

/** Save a new value: in place, or for a stream by moving it there, as dragging does. */
export function saveTaskCell(i: Item, key: string, value: string): Promise<void> | undefined {
  if (value === taskCellValue(i, key)) return undefined;
  if (key === "streams") return dropInto(i, { from: `stream:${i.primary_stream_id}`, to: `stream:${value}`, after: null, before: null });
  return act("PATCH", `api/items/${i.id}`, taskCellChange(key, value));
}
