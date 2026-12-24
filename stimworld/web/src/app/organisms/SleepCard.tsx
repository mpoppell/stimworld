/* SleepCard (organism)
   For: one night: how long you slept, from when to when, its bar, and changing its times. Today shows last night small; the Sleep page shows any night.
   Remember: a night is named by the morning you woke up. "compact" leaves out the bar and the buttons. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { NightBar } from "../molecules/NightBar";
import { dateText, duration, timeText } from "../state/health";
import type { Night } from "../state/types";
import styles from "./SleepCard.module.css";

export type SleepCardProps = { night: Night | null; goal: number; look?: "full" | "compact"; onOpen?: () => void; onChange?: () => void };

export function SleepCard({ night, goal, look = "full", onOpen, onChange }: SleepCardProps) {
  if (!night) return <section className={styles.card}><h3 className={styles.label}>Sleep</h3><Help>No night recorded yet.</Help></section>;
  const short = goal - night.asleep_min;
  const head = (
    <>
      <h3 className={styles.label}>{look === "compact" ? "Last night" : `Night to ${dateText(night.night)}`}</h3>
      <p className={styles.big}>{duration(night.asleep_min)}<span> asleep</span></p>
      <p className={styles.sub}>{`${timeText(night.start)} to ${timeText(night.end)} · ${short > 0 ? `${duration(short)} under your goal` : "your goal met"}`}</p>
    </>
  );
  if (look === "compact") {
    return <button type="button" className={`${styles.card} ${styles.open}`} onClick={onOpen}>{head}</button>;
  }
  return (
    <section className={styles.card}>
      {head}
      <NightBar night={night} />
      <p className={styles.sub}>{`In bed ${duration(night.in_bed_min)} · ${night.source === "you" ? "times you set" : "from Home Assistant"}`}</p>
      {onChange && <div className={styles.buttons}><Button kind="tonal" icon="edit" onClick={onChange}>Change times</Button></div>}
    </section>
  );
}
