/* Week (page)
   For: planning a week: its days side by side, with their events and tasks. Tasks are dragged between days to plan them.
   Remember: a phone shows one day at a time, picked from a strip of days. Opening a day goes to the Calendar's Day. */
import type { CSSProperties } from "react";
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { InlineButton } from "../atoms/InlineButton";
import { Segments } from "../atoms/Segments";
import { Tag } from "../atoms/Tag";
import { DayPill } from "../molecules/DayPill";
import { PageHead } from "../molecules/PageHead";
import { AnyDay } from "../organisms/AnyDay";
import { DayColumn } from "../organisms/DayColumn";
import { hoursShown, showHours } from "../state/timegrid";
import { Unplanned } from "../organisms/Unplanned";
import { calendarCovers, eventsOn } from "../state/agenda";
import { addDays, longDay, mondayOf, shortDate, todayIso, weekday } from "../state/dates";
import { label } from "../state/names";
import { dayPlan, isWorkDay } from "../state/plan";
import { useIsPhone } from "../state/screen";
import { useStore } from "../state/store";
import { goToWeek, onlyWorkDays, phoneDay, pickPhoneDay, shownWeek, showDays, weekName, weekTasks } from "../state/week";
import styles from "./Week.module.css";

/** Events lasting days, such as leave, said once for the week and not on every day. */
function LongEvents({ days }: { days: string[] }) {
  const events = new Map(days.flatMap(eventsOn).filter((e) => e.all_day && (e.days ?? 1) > 1).map((e) => [e.id, e]));
  if (!events.size) return null;
  return (
    <div className={styles.long}>
      <span>This week</span>
      {[...events.values()].map((e) => (
        <Tag key={e.id} context={e.context} title={`${label(e.context)}: ${shortDate(e.start)} to ${shortDate(e.end)}`}
          note={`${e.start < shownWeek() ? "until" : `${shortDate(e.start)} to`} ${shortDate(e.end)}`}>{e.title}</Tag>
      ))}
    </div>
  );
}

function Board() {
  const { S } = useStore();
  const phone = useIsPhone();
  const monday = shownWeek(), thisWeek = mondayOf(todayIso()), workOnly = onlyWorkDays();
  const { onDay, anyDay, unplanned } = weekTasks(monday);
  const all = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(monday, n));
  const days = workOnly ? all.filter(isWorkDay) : all;
  const hidden = all.filter((day) => !days.includes(day) && onDay(day).length);
  const hiddenTasks = hidden.reduce((sum, day) => sum + onDay(day).length, 0);
  const { name, range } = weekName(monday);
  const picked = phoneDay(days);
  const swipe = (step: -1 | 1) => {
    const next = days[days.indexOf(picked) + step];
    if (next) pickPhoneDay(next); else goToWeek(addDays(monday, 7 * step));
  };
  const anyCalendar = Object.values(S.settings.calendars || {}).some((v) => v !== "off");
  const plans = days.map((d) => dayPlan(d));  // every day's hours, so the days line up with Hours on
  const hoursRange: [number, number] = [Math.min(...plans.map((p) => p.from)), Math.max(...plans.map((p) => p.to))];
  return (
    <div className={styles.week}>
      <PageHead title={name || range} note={name && range}>
        <Segments label="Days to show" size="small" value={workOnly ? "work" : "all"} onPick={showDays}
          choices={[{ value: "work", text: "Work days" }, { value: "all", text: "All week" }]} />
        <Segments label="Show each day as" size="small" value={hoursShown() ? "hours" : "list"} onPick={(v) => showHours(v === "hours")}
          choices={[{ value: "list", text: "List" }, { value: "hours", text: "Hours" }]} />
        <IconButton icon="chevron_left" label="Previous week" onClick={() => goToWeek(addDays(monday, -7))} />
        {monday !== thisWeek && <Button kind="text" onClick={() => goToWeek(thisWeek)}>Today</Button>}
        <IconButton icon="chevron_right" label="Next week" onClick={() => goToWeek(addDays(monday, 7))} />
      </PageHead>
      <p className={styles.help}>
        {phone ? "Tap a day, or swipe across it for the next. Hold a task to drag it onto another day."
          : "Drag tasks onto a day to plan them, or back down to unplan them. Open a day for its full schedule."}
      </p>
      <LongEvents days={days} />
      {phone && (
        <div className={styles.pills} role="tablist" aria-label="Days">
          {days.map((day) => (
            <DayPill key={day} letter={weekday(day, "narrow")} number={Number(day.slice(8))} name={longDay(day)} count={onDay(day).length} zone={`day:${day}`}
              when={day === todayIso() ? "today" : day < todayIso() ? "past" : "future"} selected={day === picked} onPick={() => pickPhoneDay(day)} />
          ))}
        </div>
      )}
      {!all.some(calendarCovers) && anyCalendar && <p className={styles.note}>Calendars are read for this week and next only.</p>}
      {hiddenTasks > 0 && (
        <p className={styles.note}>
          {hiddenTasks} {hiddenTasks === 1 ? "task" : "tasks"} on {hidden.map((day) => weekday(day)).join(" and ")}. <InlineButton onClick={() => showDays("all")}>Show all week</InlineButton>
        </p>
      )}
      <div className={styles.board} data-board style={{ "--cols": days.length + 1 } as CSSProperties}>
        {(phone ? [picked] : days).map((day) => <DayColumn key={day} day={day} tasks={onDay(day)} onSwipe={phone ? swipe : undefined} range={hoursRange} />)}
        <AnyDay monday={monday} tasks={anyDay} />
      </div>
      <Unplanned tasks={unplanned} />
    </div>
  );
}

export function Week() {
  return <Board />;
}
