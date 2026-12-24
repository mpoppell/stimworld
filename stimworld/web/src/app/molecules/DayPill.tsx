/* DayPill (molecule)
   For: one day in the strip of days on a phone. Tap it to see that day, or drop a task on it.
   Remember: goes inside an element with role="tablist". */
import styles from "./DayPill.module.css";

export type DayPillProps = {
  /** The day's letter, "T", and its number in the month. */
  letter: string;
  number: number;
  /** The day written out, for screen readers. */
  name: string;
  /** How many tasks it has. */
  count: number;
  /** Where a task dropped here lands. */
  zone: string;
  when: "past" | "today" | "future";
  selected: boolean;
  onPick: () => void;
};

export function DayPill({ letter, number, name, count, zone, when, selected, onPick }: DayPillProps) {
  return (
    <section className={`${styles.pill} ${styles[when] ?? ""}`} role="tab" tabIndex={0} aria-selected={selected} data-zone={zone}
      aria-label={`${name}, ${count} ${count === 1 ? "task" : "tasks"}`} onClick={onPick}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } }}>
      <span className={styles.letter}>{letter}</span>
      <span className={styles.number}>{number}</span>
      <span className={styles.count}>{count || ""}</span>
      <ul data-tasks />
    </section>
  );
}
