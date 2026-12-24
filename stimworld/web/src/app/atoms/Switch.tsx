/* Switch (atom)
   For: a line that says what's on or off, with a switch at its end. With `bare`, only the switch.
   Remember: it takes effect at once. For ticking things in a list, use Checkbox. When onChange returns a promise, it shows its new side until that's done. */
import { useSoon } from "../state/soon";
import styles from "./Switch.module.css";

export type SwitchProps = {
  label: string;
  on: boolean;
  onChange: (on: boolean) => unknown;
  /** Leave out the words, where they're already beside it. Screen readers still say them. */
  bare?: boolean;
};

export function Switch({ label, on, onChange, bare }: SwitchProps) {
  const [shown, soon] = useSoon(on);
  return (
    <label className={bare ? undefined : styles.line}>
      {!bare && <span>{label}</span>}
      <span className={styles.switch}>
        <input type="checkbox" role="switch" aria-label={bare ? label : undefined} checked={shown} onChange={(e) => soon(e.target.checked, onChange(e.target.checked))} />
        <span className={styles.track} /><span className={styles.knob} />
      </span>
    </label>
  );
}
