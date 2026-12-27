/* Month (page)
   For: the Calendar's Month: a grid of weeks with each day's tasks, to open, drag to another day, or add on a day, and Unplanned tasks to drag in.
   Remember: dragging changes the planned day only. Work days / All week is Week's choice, and Colour by is saved with the view. Its address is #/v/calendar/month/2026-12. */
import type { CSSProperties } from "react";
import { useState } from "react";
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { Segments } from "../atoms/Segments";
import { PageHead } from "../molecules/PageHead";
import { MonthDay } from "../organisms/MonthDay";
import { TaskList } from "../organisms/TaskList";
import { todayIso, weekday } from "../state/dates";
import { streamById, visibleItems } from "../state/filters";
import { dayLoad, goToMonth, monthDue, monthBeside, monthGrid, monthMeetings, monthName, monthTasks, setMonthColour, shownMonth } from "../state/month";
import { useStore } from "../state/store";
import type { Item } from "../state/types";
import { onlyWorkDays, openDay, showDays } from "../state/week";
import styles from "./Month.module.css";

const byStream = (item: Item) => streamById(item.primary_stream_id ?? item.streams[0])?.color;
const byContext = (item: Item) => (item.contexts.length === 1 ? `var(--sw-${item.contexts[0]})` : "var(--md-sys-color-outline)");

/** Open tasks with no day and no week, to drag onto a day. */
function UnplannedPanel() {
  const [find, setFind] = useState("");
  const words = find.trim().toLowerCase();
  const tasks = visibleItems().filter((i) => i.status === "open" && !i.planned_day && !i.planned_week && (!words || i.title.toLowerCase().includes(words)));
  return (
    <aside className={styles.unplanned} data-zone="unplanned" aria-label="Unplanned">
      <input type="search" className={styles.find} placeholder="Find" aria-label="Find an unplanned task" value={find} onChange={(e) => setFind(e.target.value)} />
      <TaskList look="month" tasks={tasks.slice(0, 40)} noTimer />
      {tasks.length === 0 && <p className={styles.none}>{words ? "None found." : "Everything open is planned."}</p>}
    </aside>
  );
}

export function Month() {
  const { ui } = useStore();
  const [panel, setPanel] = useState(false);
  const month = shownMonth(), thisMonth = todayIso().slice(0, 7), allWeek = !onlyWorkDays();
  const weeks = monthGrid(month, allWeek), days = weeks.flatMap((w) => w.days);
  const onDay = monthTasks(days[0].day, days[days.length - 1].day), dueOn = monthDue(days[0].day, days[days.length - 1].day);
  const colourOf = ui.monthColour === "context" ? byContext : byStream;
  const names = weeks[0].days.map(({ day }) => weekday(day));
  return (
    <div className={`${styles.page} ${panel ? styles.withPanel : ""}`}>
      <PageHead title={monthName(month)}>
        <IconButton icon="chevron_left" label="Previous month" onClick={() => goToMonth(monthBeside(month, -1))} />
        {month !== thisMonth && <Button kind="text" onClick={() => goToMonth(thisMonth)}>Today</Button>}
        <IconButton icon="chevron_right" label="Next month" onClick={() => goToMonth(monthBeside(month, 1))} />
      </PageHead>
      <div className={styles.tools}>
        <Segments label="Days to show" size="small" value={allWeek ? "all" : "work"} onPick={showDays}
          choices={[{ value: "work", text: "Work days" }, { value: "all", text: "All week" }]} />
        <Segments label="Colour by" size="small" value={ui.monthColour === "context" ? "context" : "stream"} onPick={(v) => setMonthColour(v as "stream" | "context")}
          choices={[{ value: "stream", text: "Stream" }, { value: "context", text: "Home/Work" }]} />
        <Button kind={panel ? "tonal" : "text"} size="small" icon="inbox" onClick={() => setPanel(!panel)}>Unplanned</Button>
      </div>
      <div className={styles.body}>
        <div className={styles.grid} role="grid" aria-label={monthName(month)} style={{ "--days": names.length } as CSSProperties}>
          <div role="row" className={styles.row}>
            <span role="columnheader" className={styles.weekNo} aria-label="Week" />
            {names.map((name) => <span key={name} role="columnheader" className={styles.name}>{name}</span>)}
          </div>
          {weeks.map(({ week, days: shown }) => (
            <div role="row" key={week} className={styles.row}>
              <span role="rowheader" className={styles.weekNo} aria-label={`Week ${week}`}>{week}</span>
              {shown.map(({ day, inMonth }) => {
                const tasks = onDay(day);
                return (
                  <MonthDay key={day} day={day} out={!inMonth} tasks={tasks} due={dueOn(day)} load={dayLoad(day, tasks)} meetings={monthMeetings(day)} colourOf={colourOf}
                    onOpen={() => (inMonth ? openDay(day) : goToMonth(day.slice(0, 7)))} />
                );
              })}
            </div>
          ))}
        </div>
        {panel && <UnplannedPanel />}
      </div>
    </div>
  );
}
