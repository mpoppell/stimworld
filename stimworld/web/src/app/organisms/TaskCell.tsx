/* TaskCell (organism)
   For: one cell of the table of tasks: the title opens the task, and the planned day, due date, estimate and importance change in place.
   Remember: goes in a <tr>. `still` shows plain text, for a phone, and a tap opens TaskCellCard. Each field's rules are in state/task-cells. */
import { CellButton } from "../atoms/CellButton";
import { CellField } from "../atoms/CellField";
import { SmallSelect } from "../atoms/SmallSelect";
import { shortDate } from "../state/dates";
import { openDialog } from "../state/dialogs";
import { openTask } from "../state/sheet";
import type { Column } from "../state/table";
import { saveTaskCell, taskCellChoices, taskCellKind, taskCellValue } from "../state/task-cells";
import { taskValue } from "../state/task-table";
import type { Item } from "../state/types";
import styles from "./TaskCell.module.css";

export type TaskCellProps = {
  item: Item;
  column: Column;
  /** On a phone: the value as plain text, so nothing changes while scrolling; tapping it opens a card to change it. */
  still?: boolean;
};

/** What a cell says as plain text. */
function shown(i: Item, column: Column): string {
  const value = taskValue(i, column.key);
  if (value === "") return "";
  if (column.key === "estimate") return `${value}m`;
  if (column.key === "time") return `${value}m`;
  return column.type === "date" ? shortDate(String(value)) : String(value);
}

export function TaskCell({ item: i, column, still }: TaskCellProps) {
  const { key } = column, label = `${column.label} of ${i.title}`, kind = taskCellKind(i, key), save = (v: string) => saveTaskCell(i, key, v);
  if (key === "title") return (
    <th scope="row" className={styles.title}><CellButton title={`Open ${i.title}`} onClick={() => openTask(i.id)}><span>{i.title}</span></CellButton></th>
  );
  if (!kind) return <td className={styles.quiet}>{shown(i, column)}</td>;
  if (still || key === "streams") return (
    <td className={styles.still}><CellButton kind="plain" title={`Change ${label}`} onClick={() => openDialog("task-card", { task: i.id, column: key })}>{shown(i, column) || "—"}</CellButton></td>
  );
  const choices = taskCellChoices(key);
  if (choices) return <td><SmallSelect cell label={label} value={taskCellValue(i, key)} options={choices} onPick={save} /></td>;
  return <td><CellField label={label} type={kind === "choice" ? "text" : kind} value={taskCellValue(i, key)} onDone={save} /></td>;
}
