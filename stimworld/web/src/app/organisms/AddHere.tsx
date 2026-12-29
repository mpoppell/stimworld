/* AddHere (organism)
   For: the + that puts a task straight into a place (Focus, today, a day, a stream, a time): one you already have, picked from what
   matches as you type, or a new one. A button that turns into a box, which stays for the next one.
   Remember: Escape or clicking elsewhere puts the box away, but switching to another window doesn't. A task that couldn't be added stays
   in it. Enter adds the highlighted task, or a new one when none is. */
import { useId, useRef, useState } from "react";
import { IconButton } from "../atoms/IconButton";
import { addNewHere, findToAdd, putHere } from "../state/addhere";
import { hhmmOf } from "../state/estimates";
import type { Item } from "../state/types";
import styles from "./AddHere.module.css";

export type AddHereProps = {
  /** The place, as a drop zone's name: focus, today, day:<day>, stream:<id>, time:<day>. */
  zone: string;
  /** What the + and its box are called, such as "Add to Focus". */
  label: string;
  /** For a time place: the time it gives, in minutes from midnight. */
  minute?: number;
  /** For a time place in a list: a time to choose in the box, starting at `minute`. */
  askTime?: boolean;
  /** Open with the box ready, as when a Month day is double-clicked or the hours are tapped. */
  startOpen?: boolean;
  /** The box was put away. */
  onClose?: () => void;
};

const minuteOf = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

export function AddHere({ zone, label, minute, askTime, startOpen, onClose }: AddHereProps) {
  const [text, setText] = useState<string | null>(startOpen ? "" : null);
  const [lit, setLit] = useState(-1);
  const [at, setAt] = useState(minute ?? 9 * 60);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLInputElement>(null), list = useId();
  const inside = () => Boolean(box.current?.parentElement?.contains(document.activeElement));
  const close = () => { setText(null); setLit(-1); onClose?.(); };
  if (text === null) return <span className={styles.add}><IconButton icon="add" label={label} size={28} iconSize={18} onClick={() => setText("")} /></span>;
  const found = findToAdd(text, zone), when = minute === undefined && !askTime ? undefined : at;
  const done = () => setText((now) => (now === null || !inside() ? null : ""));
  const put = async (item: Item) => {
    setBusy(true);
    await putHere(zone, item, when);
    setBusy(false);
    setLit(-1);
    done();
  };
  const make = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await addNewHere(zone, text.trim(), when)) done();
    setBusy(false);
  };
  return (
    <span className={styles.open} onBlur={() => { if (!busy) setTimeout(() => { if (!inside() && document.hasFocus()) close(); }); }}>
      {askTime && <input type="time" className={styles.time} aria-label="At" value={hhmmOf(at)} step={300}
        onChange={(e) => e.target.value && setAt(minuteOf(e.target.value))} />}
      <input ref={box} role="combobox" aria-expanded={found.length > 0} aria-controls={list} aria-autocomplete="list" className={styles.box} autoFocus
        placeholder="Task, then Enter" aria-label={label} value={text} readOnly={busy}
        aria-activedescendant={lit >= 0 && found[lit] ? `${list}-${lit}` : undefined}
        onChange={(e) => { setText(e.target.value); setLit(-1); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setLit((n) => Math.max(-1, Math.min(found.length - 1, n + (e.key === "ArrowDown" ? 1 : -1))));
          }
          if (e.key === "Enter") { if (lit >= 0 && found[lit]) put(found[lit]); else make(); }
          if (e.key === "Escape") { e.nativeEvent.stopImmediatePropagation(); e.stopPropagation(); close(); }
        }} />
      {text.trim() && (
        <ul className={styles.found} id={list} role="listbox" aria-label={`${label}: tasks you have`}>
          {found.map((item, n) => (
            <li key={item.id} id={`${list}-${n}`} role="option" aria-selected={n === lit} className={n === lit ? styles.lit : undefined}
              onMouseDown={(e) => e.preventDefault()} onClick={() => put(item)}>{item.title}</li>
          ))}
          <li role="option" aria-selected={false} className={styles.fresh} onMouseDown={(e) => e.preventDefault()} onClick={make}>
            New task “{text.trim()}”
          </li>
        </ul>
      )}
    </span>
  );
}
