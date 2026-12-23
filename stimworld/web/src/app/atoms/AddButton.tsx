/* AddButton (atom)
   For: the big square + that starts a new task.
   Remember: one on screen at a time. Phones float it over the page, wider screens keep it at the top of the side bar. */
import { Icon } from "./Icon";
import styles from "./AddButton.module.css";

export type AddButtonProps = { onClick: () => void; floating?: boolean };

export function AddButton({ onClick, floating }: AddButtonProps) {
  return (
    <button type="button" className={`${styles.button} ${floating ? styles.floating : ""}`} title={floating ? undefined : "Add a task (N)"} aria-label="Add a task" onClick={onClick}>
      <Icon name="add" />
    </button>
  );
}
