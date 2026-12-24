/* NightBar (molecule)
   For: one night's sleep as a bar along the hours, from falling asleep to waking, with time in bed around it.
   Remember: times come from the night itself; the hours shown are whole hours either side. */
import { timeText } from "../state/health";
import type { Night } from "../state/types";
import styles from "./NightBar.module.css";

export function NightBar({ night }: { night: Night }) {
  const start = new Date(night.start).getTime(), end = new Date(night.end).getTime();
  const bedStart = end - night.in_bed_min * 60_000;
  const from = Math.floor(Math.min(start, bedStart) / 3_600_000) * 3_600_000, to = Math.ceil(end / 3_600_000) * 3_600_000;
  const at = (t: number) => `${((t - from) / (to - from)) * 100}%`;
  const hours = Array.from({ length: (to - from) / 3_600_000 + 1 }, (_, i) => from + i * 3_600_000);
  const step = hours.length > 9 ? 2 : 1;
  return (
    <div className={styles.night} role="img" aria-label={`Asleep from ${timeText(night.start)} to ${timeText(night.end)}`}>
      <div className={styles.track}>
        <span className={styles.bed} style={{ left: at(bedStart), right: `calc(100% - ${at(end)})` }} />
        <span className={styles.asleep} style={{ left: at(start), right: `calc(100% - ${at(end)})` }} />
      </div>
      <div className={styles.hours}>
        {hours.filter((_, i) => i % step === 0).map((h) => <span key={h} style={{ left: at(h) }}>{timeText(new Date(h).toISOString()).replace(":00", "")}</span>)}
      </div>
    </div>
  );
}
