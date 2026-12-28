/* board (state)
   For: the Board's columns (by stream, importance or status) and its one-click filter chips, which every task on it must match.
   Remember: both are saved with the view (state/tabs). Status is the markers In progress and Waiting: Waiting wins, and To do is neither.
   Dropping a task in a column sets that column's importance or status (state/drop). */
import { addDays, dueDay, mondayOf, todayIso } from "./dates";
import { IMPORTANCE } from "./names";
import { changed, ui } from "./store";
import type { Item } from "./types";

export type BoardBy = "stream" | "importance" | "status";
export type Status = "todo" | "in_progress" | "waiting";
export const STATUSES: [Status, string][] = [["todo", "To do"], ["in_progress", "In progress"], ["waiting", "Waiting"]];
export const BOARD_BY: [BoardBy, string][] = [["stream", "Stream"], ["importance", "Importance"], ["status", "Status"]];

export const statusOf = (item: Item): Status => (item.waiting ? "waiting" : item.in_progress ? "in_progress" : "todo");

export type BoardColumn = { key: string; title: string; zone: string; tasks: Item[] };
/** The columns for importance or status, each with its tasks. Streams have their own (StreamColumn). */
export function boardColumns(by: Exclude<BoardBy, "stream">, items: Item[]): BoardColumn[] {
  if (by === "importance") return IMPORTANCE.map(([value, text]) => ({ key: value, title: text, zone: `importance:${value}`, tasks: items.filter((i) => i.importance === value) }));
  return STATUSES.map(([value, text]) => ({ key: value, title: text, zone: `status:${value}`, tasks: items.filter((i) => statusOf(i) === value) }));
}

export const BOARD_CHIPS: [key: string, text: string][] = [
  ["focus", "Focus"], ["in_progress", "In progress"], ["waiting", "Waiting"], ["watching", "Watching"], ["ongoing", "Ongoing"],
  ["high", "High and above"], ["due", "Due this week"], ["today", "Planned today"],
];
function matches(item: Item, chip: string): boolean {
  switch (chip) {
    case "focus": case "in_progress": case "waiting": case "watching": case "ongoing": return Boolean(item[chip as keyof Item]);
    case "high": return item.importance === "high" || item.importance === "critical";
    case "due": { const day = item.due ? dueDay(item.due) : null; return Boolean(day && day <= addDays(mondayOf(todayIso()), 6)); }
    case "today": return item.planned_day === todayIso();
    default: return true;
  }
}
export const chipsOn = (): string[] => ui.boardChips ?? [];
export const chipsMatch = (item: Item) => chipsOn().every((chip) => matches(item, chip));

export const boardBy = (): BoardBy => (ui.boardBy as BoardBy) ?? "stream";
export function setBoardBy(by: BoardBy) { ui.boardBy = by; changed(); }
export function toggleChip(chip: string) {
  const on = chipsOn();
  ui.boardChips = on.includes(chip) ? on.filter((c) => c !== chip) : [...on, chip];
  changed();
}
