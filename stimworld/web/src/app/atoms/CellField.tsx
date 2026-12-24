/* CellField (atom)
   For: typing straight into a cell of a table.
   Remember: it has no outline and shows no name, so `label` says both the column and the row. Elsewhere use TextField. */
import { isWholeDate, useTyped } from "../state/typed";
import styles from "./CellField.module.css";

export type CellFieldProps = { label: string; type?: "text" | "number" | "date" | "url"; value: string; onDone: (text: string) => unknown };

export function CellField({ label, type = "text", value, onDone }: CellFieldProps) {
  const typed = useTyped(value, onDone);
  return (
    <input className={`${styles.cell} ${type === "number" ? styles.number : ""}`} type={type} step={type === "number" ? "any" : undefined} aria-label={label}
      title={type === "text" && value.length > 16 ? value : undefined} value={typed.shown} onChange={(e) => (type === "date" && isWholeDate(e.target.value) ? typed.pick : typed.type)(e.target.value)} onBlur={typed.done}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
  );
}
