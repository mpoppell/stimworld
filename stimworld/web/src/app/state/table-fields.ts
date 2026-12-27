/* table-fields (state)
   For: adding, renaming, changing and removing the fields people add themselves to a table (the Blueprint's or the tasks'), and giving built-in columns another name.
   Remember: a removed field's values are kept, hidden, so adding the wrong one or removing it does no harm. Each table says where its fields are kept (ownFields). */
import { act } from "./api";
import { type Column, hideIn, type TableModel } from "./table";
import type { OwnField } from "./types";

export const FIELD_TYPES = [["text", "Text"], ["longtext", "Long text"], ["number", "Number"], ["date", "Date"], ["url", "Link"], ["select", "Single choice"]] as const;

/** A field someone added, as a column. */
export const ownColumn = (f: OwnField): Column => ({ key: f.key, label: f.label, type: (f.type === "select" ? "choice" : f.type) as Column["type"],
  own: true, fieldType: f.type, choices: f.choices ?? [] });

export async function addField(table: TableModel, label: string, type: string, choices: string): Promise<void> {
  if (!table.ownFields) return;
  const made = await act("POST", table.ownFields, { label, type, choices }, `Added ${label}`);
  if (made?.field) hideIn(table, made.field.key, false);
}
export const changeField = (table: TableModel, column: Column, change: { type?: string; choices?: string; label?: string }, said?: string) =>
  act("PATCH", `${table.ownFields}/${column.key}`, change, said);
/** Give a Blueprint column another name. An empty one puts a built-in column's first name back. */
export function renameColumn(column: Column, name: string): Promise<unknown> | undefined {
  const label = name.trim();
  if (label === column.label || (column.own && !label)) return undefined;
  if (column.own) return act("PATCH", `api/register/fields/${column.key}`, { label }, `Renamed to ${label}`);
  return act("PATCH", `api/register/columns/${column.key}`, { label }, label ? `Renamed to ${label}` : `Back to ${column.builtIn}`);
}
export function removeField(table: TableModel, column: Column): void {
  if (confirm(`Delete the ${column.label} field? Values typed in it are kept, hidden.`)) act("DELETE", `${table.ownFields}/${column.key}`, undefined, `Deleted ${column.label}`);
}
