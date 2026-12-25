/* MeetingAsks (organism)
   For: on Today, each task that waits on a meeting that has now ended, asking whether it can go ahead.
   Remember: the answer goes back through onAnswer; the phone asks the same question, and either answer counts. */
import { Button } from "../atoms/Button";
import type { MeetingAsk } from "../state/types";
import styles from "./MeetingAsks.module.css";

export type MeetingAsksProps = { asks: MeetingAsk[]; onAnswer?: (connectionId: number, ready: boolean) => void };

export function MeetingAsks({ asks, onAnswer }: MeetingAsksProps) {
  if (!asks.length) return null;
  return (
    <section className={styles.card} aria-label="Meetings that have ended">
      <h3 className={styles.title}>Meetings that have ended</h3>
      {asks.map((a) => (
        <div key={a.connection_id} className={styles.ask}>
          <p className={styles.text}><b>{a.meeting_title}</b>{` has ended. Can ${a.task_title} go ahead?`}</p>
          <div className={styles.answers}>
            <Button kind="text" onClick={() => onAnswer?.(a.connection_id, false)}>Still waiting</Button>
            <Button kind="tonal" onClick={() => onAnswer?.(a.connection_id, true)}>Ready</Button>
          </div>
        </div>
      ))}
    </section>
  );
}
