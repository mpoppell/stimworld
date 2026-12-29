/* MonthDay (organism)
   For: one day in the Calendar's Month: its date, its load, its meetings, its task names (to open or drag), flags for tasks due on it, "+3 more", and adding a task on it.
   Remember: it's a place to drop a task (data-zone day:<date>), greyed days of the months beside it too. Pressing the date is `onOpen`, which the page decides. */
import { type MouseEvent, useState } from "react";
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import { dayName, longDay, minutes, todayIso } from "../state/dates";
import { openTask } from "../state/sheet";
import type { Item } from "../state/types";
import { AddHere } from "./AddHere";
import styles from "./MonthDay.module.css";
import { TaskList } from "./TaskList";

export type MonthDayProps = {
  day: string;
  /** Not a day of the month shown: greyed. */
  out?: boolean;
  tasks: Item[];
  /** Tasks due this day but planned on another, flagged. */
  due?: Item[];
  load: { minutes: number; level: "" | "over" | "far" };
  meetings: { allDay: string[]; timed: number };
  colourOf?: (item: Item) => string | undefined;
  onOpen: () => void;
};

/** How many task names show before "+3 more". */
const SHOWN = 3;
const LOAD_SAYS = { "": "of work", over: "of work, past your working hours", far: "of work, well past your working hours" };

export function MonthDay({ day, out, tasks, due = [], load, meetings, colourOf, onOpen }: MonthDayProps) {
  const [all, setAll] = useState(false), [adding, setAdding] = useState(0);
  const today = day === todayIso(), past = day < todayIso(), extra = tasks.length - SHOWN;
  const startAdding = (e: MouseEvent) => { if (!past && !(e.target as Element).closest("li, button, input")) setAdding((n) => n + 1); };
  const look = [styles.day, out && styles.out, today && styles.today, past && styles.past].filter(Boolean).join(" ");
  return (
    <section role="gridcell" className={look} data-zone={`day:${day}`} data-out={out || undefined} aria-label={longDay(day)} onDoubleClick={startAdding}>
      <div className={styles.head}>
        <button type="button" className={styles.date} title={`Open ${longDay(day)}`} onClick={onOpen}>{day.endsWith("-01") ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : Number(day.slice(8))}</button>
        {load.minutes > 0 && <span className={`${styles.load} ${styles[load.level] ?? ""}`} data-load={load.level || undefined} title={`${minutes(load.minutes)} ${LOAD_SAYS[load.level]}`}>{minutes(load.minutes)}</span>}
        {!past && <span className={styles.add}><AddHere key={adding} zone={`day:${day}`} label={`Add on ${dayName(day)}`} startOpen={adding > 0} /></span>}
      </div>
      {(meetings.allDay.length > 0 || meetings.timed > 0) && (
        <div className={styles.meetings}>
          {meetings.allDay.map((title) => <span key={title} className={styles.allDay} title={title}>{title}</span>)}
          {meetings.timed > 0 && <span>{meetings.timed === 1 ? "1 meeting" : `${meetings.timed} meetings`}</span>}
        </div>
      )}
      {due.map((item) => (
        <button key={item.id} type="button" className={styles.due} title={`Due: ${item.title}`} onClick={() => openTask(item.id)}>
          <Icon name="flag" size={14} /><span>{item.title}</span>
        </button>
      ))}
      <TaskList look="month" day={day} tasks={all ? tasks : tasks.slice(0, SHOWN)} colourOf={colourOf} noTimer />
      {extra > 0 && <Button kind="text" size="small" onClick={() => setAll(!all)}>{all ? "Fewer" : `+${extra} more`}</Button>}
    </section>
  );
}
