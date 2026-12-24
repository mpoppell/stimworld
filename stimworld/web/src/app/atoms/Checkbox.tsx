/* Checkbox (atom)
   For: a square box to tick, such as a thing you've got, or a choice in a list.
   Remember: `label` is what screen readers say. To finish a task, use Tick. */
import styles from "./Checkbox.module.css";

export type CheckboxProps = { label: string; checked: boolean; onChange: (checked: boolean) => void };

export function Checkbox({ label, checked, onChange }: CheckboxProps) {
  return <input type="checkbox" className={styles.box} aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />;
}
