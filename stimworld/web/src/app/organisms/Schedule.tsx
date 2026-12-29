/* Schedule (organism)
   For: a day's events and the tasks with a time, in order, with a line at now.
   Remember: it draws itself again every half a minute, so the line and "in 5 min" stay right.
   Hours (kept on this device) draws the day to scale, and tasks dragged from the page's lists onto it get that time (state/drag, zone time:<day>). */
import { openTask } from "../state/sheet";
import { Button } from "../atoms/Button";
import { Hint } from "../atoms/Hint";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Tick } from "../atoms/Tick";
import { AddHere } from "./AddHere";
import { Segments } from "../atoms/Segments";
import { SectionTitle } from "../atoms/SectionTitle";
import { Tag } from "../atoms/Tag";
import { ScheduleRow } from "../molecules/ScheduleRow";
import { calendarCovers, dayAgenda, type DayEvent, type Entry } from "../state/agenda";
import { minutes, now, shortDate, timeOfDay, todayIso } from "../state/dates";
import { openDialog } from "../state/dialogs";
import { windowFor } from "../state/links";
import { label } from "../state/names";
import { type DayPlan, dayPlan, type Moment, planSummary } from "../state/plan";
import { hoursShown, showHours } from "../state/timegrid";
import { changed, useStore } from "../state/store";
import { useEvery } from "../state/ticks";
import { startTimer } from "../state/timer";
import { act } from "../state/api";
import { completeTask, moveToTomorrow, originalLink, restoreTask } from "../state/tasks";
import type { Item } from "../state/types";
import { DayHours } from "./DayHours";
import styles from "./Schedule.module.css";

type Row = Entry | { worked: DayPlan["worked"][number]; start: string; end: string } | { moment: Moment; start: string; end: string };

/** A dose or a reminder: a moment, with what happened. Opens the medicine or the task. */
function MomentRow({ moment: m, start, midnight }: { moment: Moment; start: Date; midnight: number }) {
  const open = () => (m.kind === "dose" ? (location.hash = `#/health/medicine/${m.id}`) : openTask(m.id));
  return (
    <ScheduleRow title={m.title} when={timeOfDay(start)} note={m.note} icon={m.kind === "dose" ? "medication" : "notifications"}
      past={m.note !== "later" && m.note !== "due"} onOpen={open} span={[inDay(start, midnight), inDay(start, midnight)]} />
  );
}

function AllDay({ events }: { events: DayEvent[] }) {
  return (
    <div className={styles.allDay}>
      <span>All day</span>
      {events.map((e) => {
        const long = (e.days ?? 1) > 1;
        const title = [`${label(e.context)}${long ? `: ${shortDate(e.start)} to ${shortDate(e.end)}` : ""}`, e.link && `Open in ${e.link_app}`];
        return (
          <Tag key={e.id} context={e.context} note={long ? `until ${shortDate(e.end)}` : undefined} title={title.filter(Boolean).join(". ")}
            href={e.link || undefined} target={windowFor(e.link)}>{e.title}</Tag>
        );
      })}
    </div>
  );
}

/** Minutes from a day's midnight, kept within the day. */
const inDay = (when: Date, midnight: number) => Math.max(0, Math.min(24 * 60, Math.round((+when - midnight) / 60_000)));

function Line({ entry: e, at, midnight }: { entry: Entry; at: Date; midnight: number }) {
  const start = new Date(e.start), end = new Date(e.end);
  const due = Boolean(e.task && !e.planned);  // a moment, not a stretch of time
  const past = !due && end <= at, current = !due && start <= at && end > at;
  const length = Math.round((+end - +start) / 60_000);
  const place = e.location && !/^microsoft teams meeting$/i.test(e.location) ? e.location : "";
  const note = [current && `Now, until ${timeOfDay(end)}`, place, e.continues && "continues tomorrow"].filter(Boolean).join(" · ");
  const inGoogle = e.link_app === "Google Calendar" ? "Open in Google Calendar, to change it" : `Open in ${e.link_app}`;
  return (
    <ScheduleRow title={e.title} when={e.began ? "Before" : timeOfDay(start)} span={[inDay(start, midnight), inDay(end, midnight)]} length={due ? "due" : length ? minutes(length) : ""} note={note}
      context={e.context} task={Boolean(e.task)} done={e.task?.status === "done"} past={past} current={current} onOpen={() => (e.task ? openTask(e.task.id) : openDialog("event", { event: e }))}>
      {e.join && !past && <span className={styles.join}><Button kind="tonal" size="small" icon="videocam" href={e.join} target="_blank">Join</Button></span>}
      {e.task && <TaskButtons item={e.task} />}
      {e.link && <IconButton icon="open_in_new" label={inGoogle} aria-label={`${inGoogle}: ${e.title}`} href={e.link} target={windowFor(e.link)} />}
    </ScheduleRow>
  );
}

/** A task's own buttons, as in its list: its original, Move to tomorrow, the timer and the tick. */
function TaskButtons({ item }: { item: Item }) {
  const { S } = useStore();
  const open = item.status === "open", timing = S.timer.item_id === item.id && S.timer.status === "running", original = originalLink(item);
  return (
    <>
      {original && <IconButton icon="open_in_new" label={original.label} aria-label={`${original.label}: ${item.title}`} href={original.href} target={original.target} />}
      {open && <IconButton icon="event_upcoming" label={`Move ${item.title} to tomorrow`} onClick={() => moveToTomorrow(item)} />}
      {open && <IconButton icon={timing ? "pause" : "play_arrow"} label={timing ? "Pause the timer" : `Start a pomodoro on ${item.title}`}
        onClick={() => (timing ? act("POST", "api/timer/pause") : startTimer("pomodoro", item.id))} />}
      <Tick done={!open} size="small" label={open ? `Complete ${item.title}` : `Restore ${item.title}`} onClick={() => (open ? completeTask(item) : restoreTask(item))} />
    </>
  );
}

/** A stretch of worked time: fixed, opens the task. */
function Worked({ item, start, end, running, worked, midnight, latest }: { item: Item; start: Date; end: Date; running: boolean; worked: number; midnight: number; latest?: boolean }) {
  return (
    <ScheduleRow title={item.title} when={timeOfDay(start)} length={`worked ${minutes(worked)}`} note={running ? "Working on it now" : `${timeOfDay(start)} to ${timeOfDay(end)}`}
      context={item.contexts.length === 1 ? item.contexts[0] : undefined} task worked onOpen={() => openTask(item.id)} span={[inDay(start, midnight), inDay(end, midnight)]}>
      {latest && <TaskButtons item={item} />}
    </ScheduleRow>
  );
}

export function Schedule({ day = todayIso() }: { day?: string }) {
  const { S, ui } = useStore();
  const hours = hoursShown();
  useEvery(30_000);
  const { allDay, list: agenda } = dayAgenda(day);
  const isToday = day === todayIso(), plan = dayPlan(day), at = now();
  const timed = new Set(plan.timing === null ? [] : [plan.timing]);  // the timer's task: its worked rows take the place of its planned row
  const midnight = +new Date(`${day}T00:00:00`), at_ = (m: number) => new Date(midnight + m * 60_000);
  const worked: Row[] = plan.worked.map((w) => ({ worked: w, start: at_(w.start).toISOString(), end: at_(w.end).toISOString() }));
  const moments: Row[] = plan.moments.map((m) => ({ moment: m, start: at_(m.minute).toISOString(), end: at_(m.minute).toISOString() }));
  const list: Row[] = [...agenda.filter((e) => !(e.task && e.planned && timed.has(e.task.id))), ...worked, ...moments]
    .sort((a, b) => +new Date(a.start) - +new Date(b.start));
  // meetings already over fold into one line, until you ask for them
  const over = isToday ? list.filter((e) => !("worked" in e) && !("moment" in e) && !e.task && new Date(e.end) <= at) : [];
  const folded = over.length > 1 && !ui.showAll.earlier;
  const shown = folded ? list.filter((e) => !over.includes(e)) : list;
  const next = shown.findIndex((e) => new Date(e.start) > at);
  const split = !isToday ? -1 : next < 0 ? shown.length : next;  // where the line at now goes
  const last = new Map(worked.map((w) => ["worked" in w ? w.worked.item.id : 0, w]));  // each task's latest worked row: the timer's task keeps its buttons there
  const lines = (from: Row[]) => from.map((e) => ("moment" in e
    ? <MomentRow key={`${e.moment.kind}-${e.moment.id}-${e.moment.minute}`} moment={e.moment} start={new Date(e.start)} midnight={midnight} />
    : "worked" in e
    ? <Worked key={`worked-${e.worked.item.id}-${e.start}`} item={e.worked.item} start={new Date(e.start)} end={new Date(e.end)} running={e.worked.running} worked={e.worked.worked} midnight={midnight}
      latest={e.worked.item.id === plan.timing && e === last.get(e.worked.item.id)} />
    : <Line key={e.task ? `task-${e.task.id}-${e.planned}` : e.id} entry={e} at={at} midnight={midnight} />));
  const when = isToday ? "today" : "this day";
  const earliest = isToday ? Math.ceil(inDay(at, midnight) / 5) * 5 : 9 * 60;  // a task dropped in goes no earlier than now, or nine
  const anyCalendar = Object.values(S.settings.calendars || {}).some((v) => v !== "off");
  let empty = allDay.length ? `No meetings ${when}.` : `Nothing on your calendars ${when}.`;
  if (!calendarCovers(day) && anyCalendar) empty = "Calendars are read for this week and next only.";

  return (
    <section className={styles.schedule} aria-label="Schedule">
      <div className={styles.head}>
        <SectionTitle>Schedule</SectionTitle>
        {(plan.free || plan.planned) > 0 && <span className={styles.summary}>{planSummary(plan)}</span>}
        <Segments label="Show the schedule as" size="small" value={hours ? "hours" : "list"} onPick={(v) => showHours(v === "hours")}
          choices={[{ value: "list", text: "List" }, { value: "hours", text: "Hours" }]} />
      </div>
      {allDay.length > 0 && <AllDay events={allDay} />}
      {hours ? <DayHours day={day} /> : (
        <div className={styles.slots} data-zone={`slot:${day}`} data-slots="" data-earliest={earliest}>
        {list.length === 0 ? <Hint>{empty}</Hint> : (
        <ul className={styles.agenda}>
          {over.length > 1 && (
            <li>
              <button type="button" className={styles.earlier} aria-expanded={!folded} onClick={() => { ui.showAll.earlier = folded; changed(); }}>
                <Icon name={folded ? "expand_more" : "expand_less"} size={18} />{folded ? `${over.length} earlier` : "Hide earlier"}
              </button>
            </li>
          )}
          {lines(split < 0 ? shown : shown.slice(0, split))}
          {split >= 0 && <li className={styles.now} aria-label={`Now, ${timeOfDay(at)}`}><span>{timeOfDay(at)}</span></li>}
          {split >= 0 && lines(shown.slice(split))}
        </ul>
        )}
        <AddHere zone={`time:${day}`} label="Add at a time" minute={plan.gaps[0]?.[0] ?? earliest} askTime />
        </div>
      )}
    </section>
  );
}
