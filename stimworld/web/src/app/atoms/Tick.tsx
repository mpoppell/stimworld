/* Tick (atom)
   For: the round box that finishes a task, or brings back a finished one.
   Remember: the label says what pressing it does, such as "Complete Buy paint". */
import { Icon } from "./Icon";
import styles from "./Tick.module.css";

export type TickProps = {
  done?: boolean;
  label: string;
  /** "small" is for a list in a sheet, "narrow" for a day in Week, "large" for reading across a room. */
  size?: "normal" | "small" | "narrow" | "large";
  onClick?: () => void;
};

export function Tick({ done = false, label, size = "normal", onClick }: TickProps) {
  const iconSize = size === "large" ? 36 : size === "small" ? 20 : 24;
  return (
    <button type="button" aria-label={label} onClick={onClick} className={[styles.tick, styles[size], done && styles.done].filter(Boolean).join(" ")}>
      <Icon name="radio_button_unchecked" size={iconSize} />
      <Icon name="check_circle_fill" size={iconSize} />
    </button>
  );
}
