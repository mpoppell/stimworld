/* PlanningBoard (organism)
   For: planning a day in place: a header with Fill the gaps, Clear the plan and Done, the day's schedule on the left and the task lists on the right.
   Remember: the page decides what goes in each side. On a phone the lists go under the schedule. */
import type { ReactNode } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { SectionTitle } from "../atoms/SectionTitle";
import styles from "./PlanningBoard.module.css";

export type PlanningBoardProps = {
  /** "Plan today", "Plan Tomorrow". */
  title: string;
  /** How many tasks Fill the gaps would place. */
  toFill: number;
  /** A task is picked, waiting for a tap on the day. */
  picking?: boolean;
  schedule: ReactNode;
  /** The task lists. */
  children: ReactNode;
  onFill: () => void;
  onClear: () => void;
  onDone: () => void;
};

export function PlanningBoard({ title, toFill, picking, schedule, children, onFill, onClear, onDone }: PlanningBoardProps) {
  return (
    <section className={styles.board} aria-label="Planning">
      <div className={styles.head}>
        <SectionTitle>{title}</SectionTitle>
        <Help small>{picking ? "Now tap a time on the day." : "Drag a task onto your day, or tap it and then tap a time."}</Help>
        <span className={styles.actions}>
          <Button kind="tonal" icon="bolt" disabled={!toFill} onClick={onFill}>{`Fill the gaps (${toFill})`}</Button>
          <Button kind="text" onClick={onClear}>Clear the plan</Button>
          <Button kind="filled" onClick={onDone}>Done</Button>
        </span>
      </div>
      <div className={styles.halves}>
        <div className={styles.schedule}>{schedule}</div>
        <div className={styles.lists}>{children}</div>
      </div>
    </section>
  );
}
