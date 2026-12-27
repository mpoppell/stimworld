/* task-fields (state)
   For: fields of your own in the open task: each drawn like a Blueprint detail, saved as you leave it, and how many are filled in.
   Remember: which fields there are comes from the server (S.task_fields), shared by everyone; the values are kept with the task in Stimworld only.
   The table's cells change the same values through state/task-cells. */
import { act } from "./api";
import { S } from "./store";
import type { FieldDef } from "./thing-fields";
import type { Item } from "./types";

export function taskFieldDefs(): FieldDef[] {
  return (S?.task_fields ?? []).map((f) => {
    const def: FieldDef = { key: f.key, name: f.label, type: f.type === "text" ? undefined : f.type as FieldDef["type"] };
    if (f.type === "select") def.choices = [["", "—"], ...(f.choices ?? []).map((c) => [c, c] as const)];
    if (f.type === "longtext") def.rows = 3;
    if (!def.type) delete def.type;
    return def;
  });
}

/** Save one value as it's left. Empty is null, which clears it. */
export const saveTaskField = (item: Item, key: string) => (value: string | null) => act("PATCH", `api/items/${item.id}`, { fields: { [key]: value } });

export function fieldsFilled(item: Item): string {
  const all = S?.task_fields ?? [], values = item.fields ?? {};
  return `${all.filter((f) => values[f.key] !== undefined && values[f.key] !== "").length} of ${all.length}`;
}
