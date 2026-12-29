/* Schedule (organism)
   For: a day's events and the tasks with a time, in order, with a line at now.
   Remember: it draws itself again every half a minute, so the line and "in 5 min" stay right.
   Hours (kept on this device) draws the day to scale, and tasks dragged from the page's lists onto it get that time (state/drag, zone time:<day>). */
import { openTask } from "../state/sheet";
import { Button } from "../atoms/Button";
import { Hint } from "../atoms/Hint";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Segments } from "../atoms/Segments";
import { SectionTitle } from "../atoms/SectionTitle";
import { Tag } from "../atoms/Tag";
import { ScheduleRow } from "../molecules/ScheduleRow";
import { calendarCovers, dayAgenda, type DayEvent, type Entry } from "../state/agenda";
import { minutes, now, shortDate, timeOfDay, todayIso } from "../state/dates";
import { openDialog, openPlanner } from "../state/dialogs";
import { windowFor } from "../state/links";
import { label } from "../state/names";
import { dayPlan, planSummary } from "../state/plan";
import { hoursShown, showHours } from "../state/timegrid";
import { changed, useStore } from "../state/store";
import { useEvery } from "../state/ticks";
import { startTimer } from "../state/timer";
import { DayHours } from "./DayHours";
import styles from "./Schedule.module.css";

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

function Line({ entry: e, at }: { entry: Entry; at: Date }) {
  const { S } = useStore();
  const start = new Date(e.start), end = new Date(e.end);
  const due = Boolean(e.task && !e.planned);  // a moment, not a stretch of time
  const past = !due && end <= at, current = !due && start <= at && end > at;
  const length = Math.round((+end - +start) / 60_000);
  const place = e.location && !/^microsoft teams meeting$/i.test(e.location) ? e.location : "";
  const note = [current && `Now, until ${timeOfDay(end)}`, place, e.continues && "continues tomorrow"].filter(Boolean).join(" · ");
  const inGoogle = e.link_app === "Google Calendar" ? "Open in Google Calendar, to change it" : `Open in ${e.link_app}`;
  return (
    <ScheduleRow title={e.title} when={e.began ? "Before" : timeOfDay(start)} length={due ? "due" : length ? minutes(length) : ""} note={note}
      context={e.context} task={Boolean(e.task)} done={e.task?.status === "done"} past={past} current={current} onOpen={() => (e.task ? openTask(e.task.id) : openDialog("event", { event: e }))}>
      {e.join && !past && <span className={styles.join}><Button kind="tonal" size="small" icon="videocam" href={e.join} target="_blank">Join</Button></span>}
      {e.planned && current && e.task?.status !== "done" && S.timer.status === "idle" && (
        <span className={styles.join}><Button kind="tonal" size="small" icon="play_arrow" onClick={() => startTimer("pomodoro", e.task.id)}>Start</Button></span>
      )}
      {e.link && <IconButton icon="open_in_new" label={inGoogle} aria-label={`${inGoogle}: ${e.title}`} href={e.link} target={windowFor(e.link)} />}
    </ScheduleRow>
  );
}

export function Schedule({ day = todayIso() }: { day?: string }) {
  const { S, ui } = useStore();
  const hours = hoursShown();
  useEvery(30_000);
  const { allDay, list } = dayAgenda(day);
  const isToday = day === todayIso(), plan = dayPlan(day), at = now();
  // meetings already over fold into one line, until you ask for them
  const over = isToday ? list.filter((e) => !e.task && new Date(e.end) <= at) : [];
  const folded = over.length > 1 && !ui.showAll.earlier;
  const shown = folded ? list.filter((e) => !over.includes(e)) : list;
  const next = shown.findIndex((e) => new Date(e.start) > at);
  const split = !isToday ? -1 : next < 0 ? shown.length : next;  // where the line at now goes
  const lines = (from: Entry[]) => from.map((e) => <Line key={e.task ? `task-${e.task.id}-${e.planned}` : e.id} entry={e} at={at} />);
  const when = isToday ? "today" : "this day";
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
        <span className={styles.plan}><Button kind="text" icon="schedule" onClick={() => openPlanner(day)}>{isToday ? "Plan the day" : "Plan this day"}</Button></span>
      </div>
      {allDay.length > 0 && <AllDay events={allDay} />}
      {hours ? <DayHours day={day} /> : list.length === 0 ? <Hint>{empty}</Hint> : (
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
    </section>
  );
}
