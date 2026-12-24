/* OutlineRow (molecule)
   For: a line in an outline: its name opens it, and the arrow shows what's connected to it underneath.
   Remember: goes in a <ul>. Leave out `onToggle` when there's nothing more to show. */
import type { ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import styles from "./OutlineRow.module.css";

export type OutlineRowProps = {
  title: string;
  note?: string;
  icon: string;
  open?: boolean;
  onOpen: () => void;
  onToggle?: () => void;
  /** What's under it, once it's open. */
  children?: ReactNode;
};

export function OutlineRow({ title, note, icon, open = false, onOpen, onToggle, children }: OutlineRowProps) {
  return (
    <li>
      <div className={styles.line}>
        <span className={styles.arrow}>
          {onToggle && <IconButton icon={open ? "expand_more" : "chevron_right"} label={`${open ? "Close" : "Open"} ${title}`} aria-expanded={open} onClick={onToggle} />}
        </span>
        <button type="button" className={styles.name} onClick={onOpen}><Icon name={icon} /><span>{title}{note && <small>{note}</small>}</span></button>
      </div>
      {open && children && <div className={styles.under}>{children}</div>}
    </li>
  );
}
