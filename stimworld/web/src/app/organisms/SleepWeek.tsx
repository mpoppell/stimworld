/* SleepWeek (organism)
   For: the last two weeks of sleep: a bar for each night, your average, how far short of your goal the week is, and when you usually go to bed and get up.
   Remember: tapping a bar chooses that night, which the Sleep page shows above. */
import { FactList } from "../molecules/FactList";
import { SleepBars } from "../molecules/SleepBars";
import { average, duration, weekShort } from "../state/health";
import type { Health } from "../state/types";
import styles from "./SleepWeek.module.css";

export function SleepWeek({ sleep, chosen, onPick }: { sleep: Health["sleep"]; chosen?: string; onPick?: (night: string) => void }) {
  const short = weekShort(sleep.nights, sleep.goal_min);
  return (
    <section className={styles.week}>
      <h3 className={styles.title}>Last 14 nights</h3>
      <SleepBars nights={sleep.nights} goal={sleep.goal_min} chosen={chosen} onPick={onPick} />
      <FactList facts={[
        { name: "Average", value: `${duration(average(sleep.nights))}, goal ${duration(sleep.goal_min)}` },
        { name: "This week", value: short ? `${duration(short)} short of your goal` : "Your goal met every night" },
        ...(sleep.usual_bed && sleep.usual_up ? [{ name: "Usually", value: `In bed by ${sleep.usual_bed}, up at ${sleep.usual_up}` }] : []),
      ]} />
    </section>
  );
}
