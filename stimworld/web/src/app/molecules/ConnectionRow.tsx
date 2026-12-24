/* ConnectionRow (molecule)
   For: something connected to what's open: press its name to open it, or the cross to disconnect it.
   Remember: goes in a <ul>. `lead` is for a tick in place of the icon, and `children` go under the line. */
import type { ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import styles from "./ConnectionRow.module.css";

export type ConnectionRowProps = {
  title: string;
  note?: string;
  icon?: string;
  lead?: ReactNode;
  /** A word on where it also is, such as "Asana", and why that matters. */
  tag?: { text: string; title: string };
  done?: boolean;
  tooltip?: string;
  onOpen?: () => void;
  /** For a row that opens up here rather than going somewhere. */
  expanded?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  /** Another button at the end. */
  action?: ReactNode;
  children?: ReactNode;
};

export function ConnectionRow({ title, note, icon, lead, tag, done, tooltip, onOpen, expanded, onRemove, removeLabel, action, children }: ConnectionRowProps) {
  const name = <>{title}{note && <small>{note}</small>}</>;
  return (
    <li className={`${styles.row} ${done ? styles.done : ""}`} title={tooltip}>
      {lead ?? (icon && <span className={styles.icon}><Icon name={icon} size={20} /></span>)}
      {onOpen ? <button type="button" className={styles.name} aria-expanded={expanded} onClick={onOpen}>{name}</button> : <span className={styles.name}>{name}</span>}
      {tag && <span className={styles.tag} title={tag.title}>{tag.text}</span>}
      {action}
      {onRemove && <span className={styles.remove}><IconButton icon="close" label={removeLabel ?? `Remove the connection to ${title}`} onClick={onRemove} /></span>}
      {children}
    </li>
  );
}
