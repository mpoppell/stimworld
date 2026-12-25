/* table-fields (state)
   For: adding, renaming, changing and removing the fields people add themselves, and giving built-in columns another name.
   Remember: a removed field's values are kept, hidden, so adding the wrong one or removing it does no harm. */
import { act } from "./api";
import { hideColumn } from "./blueprint-table";
import type { Column } from "./table";

export const FIELD_TYPES = [["text", "Text"], ["longtext", "Long text"], ["number", "Number"], ["date", "Date"], ["url", "Link"], ["select", "Single choice"]] as const;

export async function addField(label: string, type: string, choices: string): Promise<void> {
  const made = await act("POST", "api/register/fields", { label, type, choices }, `Added ${label}`);
  if (made?.field) hideColumn(made.field.key, false);
}
export const changeField = (column: Column, change: { type?: string; choices?: string }, said?: string) => act("PATCH", `api/register/fields/${column.key}`, change, said);
/** Give a column another name. An empty one puts a built-in column's first name back. */
export function renameColumn(column: Column, name: string): Promise<unknown> | undefined {
  const label = name.trim();
  if (label === column.label || (column.own && !label)) return undefined;
  if (column.own) return act("PATCH", `api/register/fields/${column.key}`, { label }, `Renamed to ${label}`);
  return act("PATCH", `api/register/columns/${column.key}`, { label }, label ? `Renamed to ${label}` : `Back to ${column.builtIn}`);
}
export function removeField(column: Column): void {
  if (confirm(`Delete the ${column.label} field? Values typed in it are kept, hidden.`)) act("DELETE", `api/register/fields/${column.key}`, undefined, `Deleted ${column.label}`);
}
