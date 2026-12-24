/* Switch (atom)
   For: a line that says what's on or off, with a switch at its end.
   Remember: it takes effect at once. For ticking things in a list, use Checkbox. When onChange returns a promise, it shows its new side until that's done. */
import { useSoon } from "../state/soon";
import styles from "./Switch.module.css";

export type SwitchProps = { label: string; on: boolean; onChange: (on: boolean) => unknown };

export function Switch({ label, on, onChange }: SwitchProps) {
  const [shown, soon] = useSoon(on);
  return (
    <label className={styles.line}>
      <span>{label}</span>
      <span className={styles.switch}>
        <input type="checkbox" role="switch" checked={shown} onChange={(e) => soon(e.target.checked, onChange(e.target.checked))} />
        <span className={styles.track} /><span className={styles.knob} />
      </span>
    </label>
  );
}
