/* CheckLine (atom)
   For: a box to tick with its words beside it, in a list of choices.
   Remember: the whole line can be pressed. For a box without words, use Checkbox. */
import { Checkbox } from "./Checkbox";
import styles from "./CheckLine.module.css";

export type CheckLineProps = {
  text: string;
  /** A quieter word or two after it. */
  note?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function CheckLine({ text, note, checked, onChange }: CheckLineProps) {
  return <label className={styles.line}><Checkbox label={text} checked={checked} onChange={onChange} /><span>{text}{note && <small>{note}</small>}</span></label>;
}
