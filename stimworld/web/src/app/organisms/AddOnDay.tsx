/* AddOnDay (organism)
   For: adding tasks straight onto a day: a button that turns into a box, which stays for the next one.
   Remember: Escape or clicking elsewhere puts the box away, but switching to another window doesn't. A task that couldn't be added stays in it. */
import { useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { dayName } from "../state/dates";
import { addOnDay } from "../state/week";
import styles from "./AddOnDay.module.css";

export function AddOnDay({ day }: { day: string }) {
  const [text, setText] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLInputElement>(null), left = () => document.activeElement !== box.current;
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
