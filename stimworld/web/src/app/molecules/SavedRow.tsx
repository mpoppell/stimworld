/* SavedRow (molecule)
   For: something saved under a name: press it to use it, or rename or delete it.
   Remember: goes in a <ul>. */
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import styles from "./SavedRow.module.css";

export type SavedRowProps = { name: string; note?: string; on?: boolean; onUse: () => void; onRename: () => void; onDelete: () => void };

export function SavedRow({ name, note, on, onUse, onRename, onDelete }: SavedRowProps) {
  return (
    <li className={styles.row}>
      <button type="button" className={`${styles.name} ${on ? styles.on : ""}`} aria-current={on} onClick={onUse}>
        <Icon name={on ? "check" : "bookmark"} size={20} /><span>{name}</span>{note && <small>{note}</small>}
      </button>
      <IconButton icon="edit" label={`Rename ${name}`} size={32} iconSize={18} onClick={onRename} />
      <IconButton icon="delete" label={`Delete ${name}`} size={32} iconSize={18} onClick={onDelete} />
    </li>
  );
}
