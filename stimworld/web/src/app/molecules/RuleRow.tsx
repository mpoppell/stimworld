/* RuleRow (molecule)
   For: a rule in a list: on or off, its name, what it does in words, and buttons to change or delete it.
   Remember: goes in a <ul>. */
import { IconButton } from "../atoms/IconButton";
import { Switch } from "../atoms/Switch";
import styles from "./RuleRow.module.css";

export type RuleRowProps = { name: string; text: string; on: boolean; onSwitch: (on: boolean) => unknown; onEdit: () => void; onDelete: () => void };

export function RuleRow({ name, text, on, onSwitch, onEdit, onDelete }: RuleRowProps) {
  return (
    <li className={styles.row}>
      <Switch bare label={`${name} on`} on={on} onChange={onSwitch} />
      <div className={styles.words}><b>{name}</b><small>{text}</small></div>
      <IconButton icon="edit" label={`Edit ${name}`} onClick={onEdit} />
      <IconButton icon="delete" label={`Delete ${name}`} onClick={onDelete} />
    </li>
  );
}
