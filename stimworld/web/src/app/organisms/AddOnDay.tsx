/* AddOnDay (organism)
   For: adding tasks straight onto a day: a button that turns into a box, which stays for the next one.
   Remember: Escape or clicking elsewhere puts the box away, but switching to another window doesn't. A task that couldn't be added stays in it. */
import { useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { dayName } from "../state/dates";
import { addOnDay } from "../state/week";
import styles from "./AddOnDay.module.css";

export type AddOnDayProps = {
  day: string;
  /** An icon button in place of the word Add, as in a Month day. */
  small?: boolean;
  /** Open with the box ready, as when a Month day is double-clicked. */
  startOpen?: boolean;
};

export function AddOnDay({ day, small, startOpen }: AddOnDayProps) {
  const [text, setText] = useState<string | null>(startOpen ? "" : null);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLInputElement>(null), left = () => document.activeElement !== box.current;
  if (text === null && small) return <span className={styles.add}><IconButton icon="add" label={`Add on ${dayName(day)}`} size={28} iconSize={18} onClick={() => setText("")} /></span>;
  if (text === null) return <span className={styles.add}><Button kind="text" size="small" icon="add" onClick={() => setText("")}>Add</Button></span>;
  const add = async () => {
    if (!text.trim() || adding) return;
    setAdding(true);
    if (await addOnDay(day, text.trim())) setText((now) => (now === null || left() ? null : ""));
    setAdding(false);
  };
  return (
    <input ref={box} className={styles.box} autoFocus placeholder="Task, then Enter" aria-label={`Add a task on ${dayName(day)}`} value={text} readOnly={adding}
      onChange={(e) => setText(e.target.value)} onBlur={() => { if (!adding && left()) setText(null); }}
      onKeyDown={(e) => {
        if (e.key === "Enter") add();
        if (e.key === "Escape") { e.nativeEvent.stopImmediatePropagation(); setText(null); }
      }} />
  );
}
