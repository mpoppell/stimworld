/* Segments (atom)
   For: choosing one of a few short things that sit side by side, such as Home, Work or Both.
   Remember: use it for two to four choices. For more, use Chips. Tab reaches the chosen one, and the arrow keys choose another. */
import type { KeyboardEvent } from "react";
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
  const chosen = Math.max(0, choices.findIndex((c) => c.value === value));
  const arrows = (e: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = (chosen + step + choices.length) % choices.length;
    (e.currentTarget.children[to] as HTMLElement).focus();
    onPick(choices[to]!.value);
  };
  return (
    <div className={`${styles.segments} ${styles[size] ?? ""}`} role="radiogroup" aria-label={label} onKeyDown={arrows}>
      {choices.map((choice, n) => {
        const on = choice.value === value, icon = on ? "check" : choice.icon;
        return (
          <button key={choice.value} type="button" role="radio" className={styles.segment} aria-checked={on} tabIndex={n === chosen ? 0 : -1} title={choice.title} onClick={() => onPick(choice.value)}>
            {icon && <Icon name={icon} size={18} />}{choice.text}
          </button>
        );
      })}
    </div>
  );
}
