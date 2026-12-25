/* cells (state)
   For: one field of a thing in the Blueprint's table: its choices, how it reads, and the change that saves it.
   Remember: the table's cells and the phone's card both use these, so a field behaves the same in each. */
import type { Column } from "./blueprint-table";
import { kindOf, THING_KINDS, THING_STATUS, thingBelow } from "./things";
import type { Thing } from "./types";

export type Option = readonly [value: string, text: string];

const KINDS: Option[] = Object.entries(THING_KINDS).map(([kind, { name }]) => [kind, name] as const);

/** What's set now, as the value a field holds. */
export function cellValue(t: Thing, key: string): string {
  if (key === "status") return t.status;
  if (key === "kind") return t.kind;
  if (key === "where") return String(t.parent_id ?? "");
  return String(t.details?.[key] ?? "");
}

/** The choices for a field that has them, or null for one you type. */
export function cellChoices(t: Thing, column: Column, places: [id: string, name: string][]): Option[] | null {
  if (column.key === "status") return Object.entries(THING_STATUS);
  if (column.key === "kind") return KINDS;
  if (column.key === "where") {
    const inside = thingBelow(t.id);  // it can't go inside itself
    return [["", "Top level"], ...places.filter(([id]) => id !== String(t.id) && !inside.has(Number(id)))];
  }
  if (column.type === "choice") {
    const value = cellValue(t, column.key);
    return [["", "—"], ...[...new Set([...(column.choices ?? []), value])].filter(Boolean).map((c) => [c, c] as const)];
  }
  return null;
}

/** The change to send for a new value. */
export function cellChange(key: string, value: string): Partial<Thing> {
  if (key === "status") return { status: value } as Partial<Thing>;
  if (key === "kind") return { kind: value };
  if (key === "where") return { parent_id: value ? Number(value) : null };
  return { details: { [key]: value || null } };
}

/** What a field says as plain text. */
export function cellText(t: Thing, key: string, places: [id: string, name: string][]): string {
  if (key === "status") return THING_STATUS[t.status] ?? t.status;
  if (key === "kind") return kindOf(t).name;
  if (key === "where") return t.parent_id ? (places.find(([id]) => id === String(t.parent_id))?.[1] ?? "").trim() : "Top level";  // without the tree's indent
  return cellValue(t, key);
}
