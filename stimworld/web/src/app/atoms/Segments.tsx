/* Segments (atom)
   For: choosing one of a few short things that sit side by side, such as Home, Work or Both.
   Remember: use it for two to four choices. For more, use Chips. */
import { Icon } from "./Icon";
import styles from "./Segments.module.css";

export type SegmentsProps = {
  /** What's being chosen, for screen readers. */
  label: string;
  choices: { value: string; text: string; icon?: string; title?: string }[];
  value: string;
  onPick: (value: string) => void;
  /** "wide" gives every choice the same roomy width. */
  size?: "small" | "normal" | "wide";
};

export function Segments({ label, choices, value, onPick, size = "normal" }: SegmentsProps) {
  return (
    <div className={`${styles.segments} ${styles[size] ?? ""}`} role="radiogroup" aria-label={label}>
      {choices.map((choice) => {
        const on = choice.value === value, icon = on ? "check" : choice.icon;
        return (
          <button key={choice.value} type="button" role="radio" className={styles.segment} aria-checked={on} title={choice.title} onClick={() => onPick(choice.value)}>
            {icon && <Icon name={icon} size={18} />}{choice.text}
          </button>
        );
      })}
    </div>
  );
}
