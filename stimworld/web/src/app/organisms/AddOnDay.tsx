/* AddOnDay (organism)
   For: adding tasks straight onto a day: a button that turns into a box, which stays for the next one.
   Remember: Escape or clicking elsewhere puts the box away. A task that couldn't be added stays in it. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { dayName } from "../state/dates";
import { addOnDay } from "../state/week";
import styles from "./AddOnDay.module.css";

export function AddOnDay({ day }: { day: string }) {
  const [text, setText] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (text === null) return <span className={styles.add}><Button kind="text" size="small" icon="add" onClick={() => setText("")}>Add</Button></span>;
  const add = async () => {
    if (!text.trim() || adding) return;
    setAdding(true);
    if (await addOnDay(day, text.trim())) setText((now) => (now === null ? null : ""));
    setAdding(false);
  };
  return (
    <input className={styles.box} autoFocus placeholder="Task, then Enter" aria-label={`Add a task on ${dayName(day)}`} value={text} readOnly={adding}
      onChange={(e) => setText(e.target.value)} onBlur={() => setText(null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") add();
        if (e.key === "Escape") { e.nativeEvent.stopImmediatePropagation(); setText(null); }
      }} />
  );
}
