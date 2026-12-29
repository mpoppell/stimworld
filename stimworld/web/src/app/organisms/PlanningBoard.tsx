/* PlanningBoard (organism)
   For: planning a day in place: the day's schedule, with the task lists right beside it.
   Remember: the Day | Plan switch and the planning controls (PlanningTools) are in the page's heading. Each side is only as wide as it needs;
   spare width stays at the right edge. Under 840 px the lists go under the schedule. */
import type { ReactNode } from "react";
import styles from "./PlanningBoard.module.css";

export type PlanningBoardProps = {
  schedule: ReactNode;
  /** The task lists. */
  children: ReactNode;
};

export function PlanningBoard({ schedule, children }: PlanningBoardProps) {
  return (
    <section className={styles.halves} aria-label="Planning">
      <div className={styles.schedule}>{schedule}</div>
      <div className={styles.lists}>{children}</div>
    </section>
  );
}
