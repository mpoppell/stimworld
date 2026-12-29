/* PlanningTools (organism)
   For: planning a day's controls, beside the Day | Plan switch: a short hint, Fill the gaps and Clear the plan.
   Remember: only as big as their words; the page puts them in its heading while planning. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import styles from "./PlanningTools.module.css";

export type PlanningToolsProps = {
  /** How many tasks Fill the gaps would place. */
  toFill: number;
  /** A task is picked, waiting for a tap on the day. */
  picking?: boolean;
  onFill: () => void;
  onClear: () => void;
};

export function PlanningTools({ toFill, picking, onFill, onClear }: PlanningToolsProps) {
  return (
    <span className={styles.tools}>
      <Help small>{picking ? "Now tap a time on the day." : "Drag or tap a task onto your day."}</Help>
      <Button kind="tonal" size="small" icon="bolt" disabled={!toFill} onClick={onFill}>{`Fill the gaps (${toFill})`}</Button>
      <Button kind="text" size="small" onClick={onClear}>Clear the plan</Button>
    </span>
  );
}
