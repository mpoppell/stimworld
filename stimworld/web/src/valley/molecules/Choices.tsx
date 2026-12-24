/* Choices (molecule)
   For: a few buttons side by side where one is on, such as Home, Work and Both.
   Remember: "wide" shares the whole width between them, for the editor's tools. */
import styles from "./Choices.module.css";

export type ChoicesProps<V extends string> = {
  id?: string;
  /** What's being chosen, for screen readers. */
  label: string;
  /** Marks each button with data-<name>="its value", for the tests. */
  name: string;
  choices: (readonly [V, string])[];
  value: V;
  onPick: (value: V) => void;
  size?: "normal" | "wide";
};

export function Choices<V extends string>({ id, label, name, choices, value, onPick, size = "normal" }: ChoicesProps<V>) {
  return (
    <div id={id} className={`${styles.choices} ${styles[size]}`} role="group" aria-label={label}>
      {choices.map(([v, text]) => <button key={v} type="button" {...{ [`data-${name}`]: v }} aria-pressed={v === value} onClick={() => onPick(v)}>{text}</button>)}
    </div>
  );
}
