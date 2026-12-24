/* SleepBars (molecule)
   For: a bar for each night's sleep, against a dashed line for your goal, with the day you woke under each.
   Remember: it's given the nights in any order and draws them oldest first; onPick opens one. A night under your goal is the lighter bar. */
import { dayLetter, duration } from "../state/health";
import type { Night } from "../state/types";
import styles from "./SleepBars.module.css";

export type SleepBarsProps = { nights: Night[]; goal: number; chosen?: string; onPick?: (night: string) => void };

export function SleepBars({ nights, goal, chosen, onPick }: SleepBarsProps) {
  const sorted = [...nights].sort((a, b) => a.night.localeCompare(b.night));
  const top = Math.max(goal * 1.15, ...sorted.map((n) => n.asleep_min));
  return (
    <div className={styles.chart} role="group" aria-label="Sleep each night">
      <div className={styles.goal} style={{ bottom: `${(goal / top) * 100}%` }}><span>{`Goal ${duration(goal)}`}</span></div>
      {sorted.map((n) => (
        <button key={n.night} type="button" className={`${styles.night} ${n.night === chosen ? styles.chosen : ""}`}
          aria-label={`${new Date(`${n.night}T12:00:00`).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "short" })}: ${duration(n.asleep_min)}`}
          aria-pressed={n.night === chosen} onClick={onPick && (() => onPick(n.night))}>
          <span className={`${styles.bar} ${n.asleep_min < goal ? styles.short : ""}`} style={{ height: `${(n.asleep_min / top) * 100}%` }} />
          <span className={styles.day}>{dayLetter(n.night)}<small>{Number(n.night.slice(8))}</small></span>
        </button>
      ))}
    </div>
  );
}
