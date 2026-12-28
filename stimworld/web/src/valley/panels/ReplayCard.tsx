/* ReplayCard (panel)
   For: the end of the week's replay: what got done by stream, hours logged against what you can work, what carried over (with what to do about each) and next week's load.
   Remember: the carried-over buttons tell Stimworld through carried.ts; next week's load is planned estimates against capacity, day by day. */
import { useValley } from "../world/changes";
import { REPLAY, type ReplayWeek } from "../world/replay";
import { Kicker } from "../atoms/Kicker";
import { Panel } from "../atoms/Panel";
import { PanelButton } from "../atoms/PanelButton";
import { handleCarried, planWeek } from "./carried";
import styles from "./ReplayCard.module.css";

const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10}h`;
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" });

export function ReplayCard({ week }: { week: ReplayWeek }) {
  useValley();
  const s = week.summary, streams = Object.entries(s.by_stream).sort((a, b) => b[1] - a[1]);
  const today = new Date(), now = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const plan = planWeek(week.week, now);
  const most = Math.max(1, ...s.next_week.map((d) => Math.max(d.planned_minutes, d.capacity_minutes)));
  return (
    <Panel as="section" id="replayCard" className={styles.card} aria-label="How the week went">
      <Kicker>{week.this_week ? "This week so far" : "The week"}</Kicker>
      <h2 className={styles.big}>{s.done} done · {hours(s.logged_minutes)} logged of {hours(s.capacity_minutes)}</h2>
      {streams.length > 0 && <p className={styles.streams}>{streams.map(([name, n]) => `${name} ${n}`).join(" · ")}</p>}
      {s.carried.length > 0 && (
        <>
          <h3 className={styles.head}>Carried over</h3>
          <ul className={styles.carried}>
            {s.carried.map((t) => (
              <li key={t.id}>
                <span className={styles.title}>{t.title}</span>
                {REPLAY.handled[t.id] ? <span className={styles.handled}>{REPLAY.handled[t.id]}</span> : (
                  <span className={styles.ways}>
                    <PanelButton size="small" onClick={() => handleCarried(t.id, "next", week.week, now)}>{plan.label}</PanelButton>
                    <PanelButton size="small" onClick={() => handleCarried(t.id, "inbox", week.week, now)}>Inbox</PanelButton>
                    <PanelButton size="small" onClick={() => handleCarried(t.id, "drop", week.week, now)}>Drop</PanelButton>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className={styles.head}>{week.this_week ? "Next week" : "The week after"}</h3>
      {!s.next_week.some((d) => d.planned_minutes) && <p className={styles.streams}>Nothing with an estimate planned yet.</p>}
      <div className={styles.load} role="list">
        {s.next_week.map((d) => {
          const over = d.planned_minutes > d.capacity_minutes;
          return (
            <div key={d.date} role="listitem" className={styles.day} aria-label={`${short(d.date)}: ${hours(d.planned_minutes)} planned of ${hours(d.capacity_minutes)}`}>
              <div className={styles.track}>
                <div className={styles.cap} style={{ height: `${(d.capacity_minutes / most) * 100}%` }} />
                <div className={`${styles.planned} ${over ? styles.over : ""}`} style={{ height: `${(d.planned_minutes / most) * 100}%` }} />
              </div>
              <span>{short(d.date)}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
