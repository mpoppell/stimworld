/* ScheduleRow (molecule)
   For: one line of a day's schedule: when, what, and a button to join or start it.
   Remember: tasks with a time sit among the events, told apart by their icon. */
import type { MouseEvent, ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import styles from "./ScheduleRow.module.css";

export type ScheduleRowProps = {
  title: string;
  /** "9:30 am", or "Before" when it began the day before. */
  when: string;
  /** How long it lasts, or "due". */
  length?: string;
  note?: string;
  context?: string;
  task?: boolean;
  /** A finished task: stays in its place, struck through. */
  done?: boolean;
  /** Time worked on a task: fixed, quieter. */
  worked?: boolean;
  /** A moment, such as a dose or a reminder: its icon in place of the task's, quieter, with no length. */
  icon?: string;
  past?: boolean;
  current?: boolean;
  onOpen?: () => void;
  /** Its start and end, in minutes from the day's midnight: where a task dropped between rows goes (state/slots). */
  span?: [start: number, end: number];
  /** Its buttons. */
  children?: ReactNode;
};

export function ScheduleRow({ title, when, length = "", note = "", context, task, done, worked, icon, past, current, onOpen, span, children }: ScheduleRowProps) {
  const click = (e: MouseEvent) => { if (!(e.target as Element).closest("button, a")) onOpen?.(); };
  return (
    <li className={[styles.row, past && styles.past, current && styles.current, task && styles.task, done && styles.done, worked && styles.worked, icon && styles.moment].filter(Boolean).join(" ")} tabIndex={0} onClick={click}
      data-start={span?.[0]} data-end={span?.[1]}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen?.(); }}>
      <span className={styles.when}><b>{when}</b><small>{length}</small></span>
      <span className={`${styles.bar} ${context === "home" || context === "work" ? styles[context] : ""}`} />
      <span className={styles.what}>
        <span className={styles.title}>{(icon || task) && <Icon name={icon ?? (worked ? "timer" : "task_alt")} size={18} />}{title}</span>
        <small>{note}</small>
      </span>
      <span className={styles.buttons}>{children}</span>
    </li>
  );
}
