/* DayColumn (organism)
   For: one day on the Week page: its events, its tasks, a place to drop others and a way to add one.
   Remember: pressing its date opens the day on a page of its own, which is the page WeekDay. With Hours on, its meetings and timed tasks are drawn to scale (DayHours). */
import { Icon } from "../atoms/Icon";
import { Tag } from "../atoms/Tag";
import { DayEvents } from "../molecules/DayEvents";
import { eventsOn } from "../state/agenda";
import { dayName, longDay, todayIso, weekday } from "../state/dates";
import { minuteOf } from "../state/estimates";
import { isWorkDay } from "../state/plan";
import { useStore } from "../state/store";
import { swipeAcross } from "../state/swipe";
import type { Item } from "../state/types";
import { openDay } from "../state/week";
import { AddHere } from "./AddHere";
import { hoursShown } from "../state/timegrid";
import { DayHours } from "./DayHours";
import styles from "./DayColumn.module.css";
import { TaskList } from "./TaskList";

export type DayColumnProps = {
  day: string;
  tasks: Item[];
  /** On a phone, what a swipe across the day does. */
  onSwipe?: (step: -1 | 1) => void;
  /** With Hours on: the hours every day of the week shares, so they line up. */
  range?: [number, number];
};

export function DayColumn({ day, tasks, onSwipe, range }: DayColumnProps) {
  const { S } = useStore();
  const { context } = S.context, { work_start, work_end } = S.settings;
  const hours = hoursShown();  // the day to scale, with its untimed tasks below to drag on
  const today = day === todayIso(), past = day < todayIso(), events = eventsOn(day);
  const look = [styles.day, today && styles.today, past && !tasks.length && styles.bare, !isWorkDay(day) && styles.off];
  return (
    <section className={look.filter(Boolean).join(" ")} data-zone={`day:${day}`} aria-label={longDay(day)}
      onPointerDown={onSwipe && ((e) => swipeAcross(e, onSwipe))}>
      <button type="button" className={styles.head} title={`Open ${longDay(day)}`} onClick={() => openDay(day)}>
        <span className={styles.name}>{weekday(day)}</span>
        <span className={styles.number}>{Number(day.slice(8))}</span>
        {today && <span className={styles.tag}><Tag>Today</Tag></span>}
        <span className={styles.count}>{tasks.length ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : ""}</span>
        <Icon name="chevron_right" size={18} />
      </button>
      {hours ? <DayHours day={day} compact range={range} /> : <DayEvents past={past} allDay={events.filter((e) => e.all_day && (e.days ?? 1) <= 1)}
        meetings={events.filter((e) => !e.all_day && (context === "both" || e.context === context))}
        workday={Math.max(minuteOf(work_end || "17:00") - minuteOf(work_start || "09:00"), 60)} onMore={() => openDay(day)} />}
      <TaskList look="day" tasks={hours ? tasks.filter((i) => !i.planned_time) : tasks} noTimer hide={{ day: true }} />
      {!past && <AddHere zone={`day:${day}`} label={`Add on ${dayName(day)}`} />}
    </section>
  );
}
