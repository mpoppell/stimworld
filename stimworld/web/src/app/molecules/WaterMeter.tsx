/* WaterMeter (molecule)
   For: how much water you've had today, against the day's goal, with a button to add some.
   Remember: the numbers come from the Wellbeing Tracker (state/water). Without it, don't show this at all. */
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import type { Water } from "../state/water";
import styles from "./WaterMeter.module.css";

/** "glasses" as "glass", when there's one. */
const single = (unit: string) => unit.replace(/(ss)es$|s$/, "$1");

export function WaterMeter({ today, goal, step, unit, onAdd }: Water & { onAdd?: () => void }) {
  return (
    <div className={styles.water}>
      <Icon name="water_drop" />
      <span className={styles.words}>{`Water: ${today} of ${goal} ${unit}`}</span>
      <span className={styles.bar} role="meter" aria-label="Water today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={today}>
        <span style={{ width: `${Math.min(100, Math.round((today / goal) * 100))}%` }} />
      </span>
      <Button kind="tonal" onClick={onAdd}>{`+${step} ${step === 1 ? single(unit) : unit}`}</Button>
    </div>
  );
}
