/* ThingCell (organism)
   For: one cell of the Blueprint's table, changed right there, for any column.
   Remember: goes in a <tr>. `still` shows plain text, for a phone. `places` is every place, worked out once for the whole table because it's slow. */
import { CellButton } from "../atoms/CellButton";
import { CellField } from "../atoms/CellField";
import { IconTile } from "../atoms/IconTile";
import { SmallSelect } from "../atoms/SmallSelect";
import { act } from "../state/api";
import { revealThing } from "../state/blueprint";
import { type Column, valueOf } from "../state/blueprint-table";
import { openThing } from "../state/sheet";
import { kindOf, THING_KINDS, THING_STATUS, thingBelow } from "../state/things";
import type { Thing } from "../state/types";
import styles from "./ThingCell.module.css";

const KINDS = Object.entries(THING_KINDS).map(([kind, { name }]) => [kind, name] as const);

/** What a cell says as plain text. */
function shown(t: Thing, key: string, value: string, places: [id: string, name: string][]): string {
  if (key === "status") return THING_STATUS[t.status] ?? t.status;
  if (key === "kind") return kindOf(t).name;
  if (key === "where") return t.parent_id ? (places.find(([id]) => id === String(t.parent_id))?.[1] ?? "").trim() : "Top level";  // without the tree's indent
  return value;
}

export type ThingCellProps = {
  thing: Thing;
  column: Column;
  places: [id: string, name: string][];
  /** On a phone: the value as plain text, to change in the thing's sheet, so nothing changes while scrolling. */
  still?: boolean;
};

export function ThingCell({ thing: t, column, places, still }: ThingCellProps) {
  const { key, type } = column, label = `${column.label} of ${t.name}`, value = String(t.details?.[key] ?? "");
  if (still && !["name", "open", "files"].includes(key)) return <td className={styles.still}>{shown(t, key, value, places)}</td>;
  const save = (change: Partial<Thing>) => act("PATCH", `api/things/${t.id}`, change);
  const saveDetail = (text: string) => save({ details: { [key]: text || null } });
  switch (key) {
    case "name": return (
      <td className={styles.name}><CellButton title={`Edit ${t.name}`} onClick={() => openThing(t.id)}><IconTile icon={kindOf(t).icon} size="small" /><span>{t.name}</span></CellButton></td>
    );
    case "status": return <td><SmallSelect cell label={label} value={t.status} options={Object.entries(THING_STATUS)} onPick={(status) => save({ status })} /></td>;
    case "kind": return <td><SmallSelect cell label={label} value={t.kind} options={KINDS} onPick={(kind) => save({ kind })} /></td>;
    case "where": {
      const inside = thingBelow(t.id);  // it can't go inside itself
      const options = places.filter(([id]) => id !== String(t.id) && !inside.has(Number(id)));
      return <td><SmallSelect cell label={label} value={String(t.parent_id ?? "")} options={[["", "Top level"], ...options]} onPick={(id) => save({ parent_id: id ? Number(id) : null })} /></td>;
    }
    case "open": case "files": {
      const n = Number(valueOf(t, key));
      return <td className={styles.number}>{n > 0 && <CellButton title={`Show ${t.name} in the tree`} onClick={() => revealThing(t.id)}>{n}</CellButton>}</td>;
    }
  }
  if (type === "choice") {
    const choices = [...new Set([...(column.choices ?? []), value])].filter(Boolean);
    return <td><SmallSelect cell label={label} value={value} options={[["", "—"], ...choices.map((c) => [c, c] as const)]} onPick={saveDetail} /></td>;
  }
  return <td><CellField label={label} type={type === "longtext" ? "text" : type} value={value} onDone={saveDetail} /></td>;
}
