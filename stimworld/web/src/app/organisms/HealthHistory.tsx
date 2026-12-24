/* HealthHistory (organism)
   For: what you've logged, day by day, newest first: each entry's time, what it was and its value, and the day's mood.
   Remember: it only shows; changing an entry is on the Today tab. */
import { Help } from "../atoms/Help";
import type { HealthDay } from "../state/types";
import styles from "./HealthHistory.module.css";

const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "short" });

export function HealthHistory({ days }: { days: HealthDay[] }) {
  if (!days.length) return <Help>Nothing logged yet.</Help>;
  return (
    <div className={styles.days}>
      {days.map((d) => (
        <section key={d.day} className={styles.day}>
          <div className={styles.head}><h3>{dayName(d.day)}</h3>{d.mood && <span>{`Mood ${d.mood.toLowerCase()}`}</span>}</div>
          <ul>{d.entries.map((e, i) => <li key={i}><span className={styles.time}>{e.time}</span><strong>{e.name}</strong><span>{e.value}</span></li>)}</ul>
        </section>
      ))}
    </div>
  );
}
