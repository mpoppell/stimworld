/* ThingCell (organism)
   For: one cell of the Blueprint's table, changed right there, for any column.
   Remember: goes in a <tr>. `still` shows plain text, for a phone, and a tap opens CellCard. Each field's rules are in state/cells. `places` is every place, worked out once for the whole table because it's slow. */
import { CellButton } from "../atoms/CellButton";
import { CellField } from "../atoms/CellField";
import { IconTile } from "../atoms/IconTile";
import { SmallSelect } from "../atoms/SmallSelect";
import { act } from "../state/api";
import { revealThing } from "../state/blueprint";
import { valueOf } from "../state/blueprint-table";
import type { Column } from "../state/table";
import { openThing } from "../state/sheet";
import { cellChange, cellChoices, cellText, cellValue } from "../state/cells";
import { openDialog } from "../state/dialogs";
import { kindOf } from "../state/things";
import type { Thing } from "../state/types";
import styles from "./ThingCell.module.css";

export type ThingCellProps = {
  thing: Thing;
  column: Column;
  places: [id: string, name: string][];
  /** On a phone: the value as plain text, so nothing changes while scrolling; tapping it opens a card to change it. */
  still?: boolean;
};

export function ThingCell({ thing: t, column, places, still }: ThingCellProps) {
  const { key, type } = column, label = `${column.label} of ${t.name}`, value = String(t.details?.[key] ?? "");
  if (still && !["name", "open", "files"].includes(key)) return (
    <td className={styles.still}><CellButton kind="plain" title={`Change ${label}`} onClick={() => openDialog("cell-card", { thing: t.id, column: key })}>{cellText(t, key, places) || "—"}</CellButton></td>
  );
  const save = (change: Partial<Thing>) => act("PATCH", `api/things/${t.id}`, change);
  const saveDetail = (text: string) => save(cellChange(key, text));
  const choices = cellChoices(t, column, places);
  switch (key) {
    case "name": return (
      <td className={styles.name}><CellButton title={`Edit ${t.name}`} onClick={() => openThing(t.id)}><IconTile icon={kindOf(t).icon} size="small" /><span>{t.name}</span></CellButton></td>
    );
    case "open": case "files": {
      const n = Number(valueOf(t, key));
      return <td className={styles.number}>{n > 0 && <CellButton title={`Show ${t.name} in the tree`} onClick={() => revealThing(t.id)}>{n}</CellButton>}</td>;
    }
  }
  if (choices) return <td><SmallSelect cell label={label} value={cellValue(t, key)} options={choices} onPick={(v) => save(cellChange(key, v))} /></td>;
  return <td><CellField label={label} type={type === "longtext" || type === "choice" ? "text" : type} value={value} onDone={saveDetail} /></td>;
}
