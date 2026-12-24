/* ColumnHead (molecule)
   For: a table column's heading. Pressing it opens the column's menu, and it can be dragged to another place.
   Remember: goes in a <tr>. Without `onDropped` it stays where it is and nothing can be put before it. */
import { type DragEvent, useState } from "react";
import { Icon } from "../atoms/Icon";
import styles from "./ColumnHead.module.css";

export type ColumnHeadProps = {
  /** Its own key, which is what a heading dropped on it hears about. */
  id: string;
  label: string;
  sorted?: 1 | -1;
  filtered?: boolean;
  onMenu: (at: DOMRect) => void;
  /** Another heading, by its id, was dropped on this one. */
  onDropped?: (id: string) => void;
};
let held: string | null = null;

export function ColumnHead({ id, label, sorted, filtered, onMenu, onDropped }: ColumnHeadProps) {
  const [over, setOver] = useState(false);
  const drag = onDropped && {
    draggable: true,
    onDragStart: (e: DragEvent) => { held = id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); },
    onDragEnd: () => { held = null; },
    onDragOver: (e: DragEvent) => { if (held && held !== id) { e.preventDefault(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); if (held && held !== id) onDropped(held); held = null; },
  };
  return (
    <th scope="col" {...drag} className={`${styles.head} ${sorted ? styles.sorted : ""} ${over ? styles.over : ""}`}
      aria-sort={sorted ? (sorted > 0 ? "ascending" : "descending") : undefined}>
      <button type="button" title={`${label}: sort, filter, rename`} aria-haspopup="dialog" onClick={(e) => onMenu(e.currentTarget.getBoundingClientRect())}>
        {label}
        {sorted && <Icon name={sorted > 0 ? "arrow_upward" : "arrow_downward"} size={16} />}
        {filtered && <Icon name="filter_list" size={16} />}
        <span className={styles.more}><Icon name="keyboard_arrow_down" size={16} /></span>
      </button>
    </th>
  );
}
