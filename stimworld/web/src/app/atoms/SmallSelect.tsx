/* SmallSelect (atom)
   For: choosing one of a few things inside a table, where the column's heading already names it.
   Remember: everywhere else use SelectField, which shows its own name. */
import { useSoon } from "../state/soon";
import styles from "./SmallSelect.module.css";

export type SmallSelectProps = {
  label: string;
  value: string;
  options: readonly (readonly [value: string, text: string])[];
  onPick: (value: string) => unknown;
  /** Fill a cell of the table, without an outline of its own. */
  cell?: boolean;
};

export function SmallSelect({ label, value, options, onPick, cell }: SmallSelectProps) {
  const [shown, soon] = useSoon(value);
  return (
    <select className={cell ? styles.cell : styles.select} aria-label={label} value={shown} onChange={(e) => soon(e.target.value, onPick(e.target.value))}>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}
