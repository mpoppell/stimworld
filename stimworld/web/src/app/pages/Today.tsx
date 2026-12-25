/* Today (page)
   For: the day: focus tasks, the schedule, what's planned, what's done and what's coming.
   Remember: every section is a place to drop a task. Focus comes first, because it's what the day is for. */
import { Button } from "../atoms/Button";
import { Segments } from "../atoms/Segments";
import { WaterMeter } from "../molecules/WaterMeter";
import { MeetingAsks } from "../organisms/MeetingAsks";
import { Schedule } from "../organisms/Schedule";
import { SetupCard } from "../organisms/SetupCard";
import { TaskList } from "../organisms/TaskList";
import { TaskSection } from "../organisms/TaskSection";
import { nextUp } from "../state/agenda";
import { act } from "../state/api";
import { addDays, dueDay, todayIso } from "../state/dates";
import { visibleItems } from "../state/filters";
import { label } from "../state/names";
import { useIsPhone } from "../state/screen";
import { changed, useStore } from "../state/store";
import { useEvery } from "../state/ticks";
import type { Item } from "../state/types";
import { addWater, useWater } from "../state/water";
import styles from "./Today.module.css";

/** How many unplanned tasks to offer at first. */
const OFFERED = 8;

function NextUp() {
  useEvery(30_000);
  const text = nextUp();
  return text && <span>{text}</span>;
}

/** Tasks with no day or week yet, folded away until you want to add one. */
function Unplanned({ tasks }: { tasks: Item[] }) {
  const { ui } = useStore();
  const open = ui.showAll.unplanned, all = ui.showAll["section:unplanned"] || tasks.length <= OFFERED;
  const show = (key: string, value: boolean) => () => { ui.showAll[key] = value; changed(); };
  return (
    <div className={styles.unplanned}>
      <Button kind="text" icon={open ? "expand_less" : "playlist_add"} onClick={show("unplanned", !open)}>
        {open ? "Hide unplanned" : `Add from unplanned (${tasks.length})`}
      </Button>
      {open && <TaskList tasks={all ? tasks : tasks.slice(0, OFFERED)} look="bare" addToday noTimer />}
      {open && !all && <Button kind="text" onClick={show("section:unplanned", true)}>{`Show ${tasks.length - OFFERED} more`}</Button>}
    </div>
  );
}

export function Today() {
  const { S, ui } = useStore();
  const water = useWater();
  const phone = useIsPhone();
  const iso = todayIso(), items = visibleItems();
  const open = items.filter((i) => i.status === "open"), done = items.filter((i) => i.status === "done");
  const today = open.filter((i) => i.today), carried = today.filter((i) => i.carried), planned = today.filter((i) => !i.carried);
  const focus = planned.filter((i) => i.focus), rest = planned.filter((i) => !i.focus);
  const weekEnd = addDays(iso, 6);
  const upcoming = open.filter((i) => !i.today && (i.planned_day ? i.planned_day <= weekEnd : i.due && dueDay(i.due)! <= weekEnd));
  const unplanned = open.filter((i) => !i.today && !i.planned_day && !i.planned_week && !upcoming.includes(i));
  const count = (importance: string) => today.filter((i) => i.importance === importance).length;
  const counts = ([[today.length, "to do", true], [count("critical"), "critical"], [count("high"), "high"], [done.length, "done"]] as const)
    .filter(([n, , always]) => n || always).map(([n, what]) => `${n} ${what}`);
  const everything = ui.filter === "all" && !ui.search;

  return (
    <div>
      {phone && <div className={styles.dayWeek}><Segments label="Show" size="small" value={"today"} onPick={(v) => { location.hash = `#/${v}`; }} choices={[{ value: "today", text: "Day" }, { value: "week", text: "Week" }]} /></div>}
      <div className={styles.head}>
        <h2>{new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <span>{`${label(S.context.context)}: ${counts.join(", ")}`}</span>
        <NextUp />
      </div>
      {water && <WaterMeter {...water} onAdd={addWater} />}
      {everything && <SetupCard />}
      {!ui.search && <MeetingAsks asks={S.meeting_asks ?? []} onAnswer={(id, ready) => act("POST", `/api/connections/${id}/met`, { ready }, ready ? "Ready to start" : "Still waiting")} />}
      {ui.filter === "done" ? <TaskSection title="Completed in the last week" tasks={done} empty="Nothing completed in the last week yet." /> : (
        <>
          <TaskSection title="Focus" zone="focus" tasks={focus} empty="Drag a task here to make it one of today's focus tasks." />
          {(everything || (ui.filter === "today" && !ui.search)) && <Schedule />}
          {carried.length > 0 && <TaskSection title="Carried over" zone="carried" tasks={carried} />}
          <TaskSection title={focus.length ? "Also today" : "Today"} zone="today" tasks={rest}
            empty={today.length ? "Drag a task here to plan it for today." : "Nothing else planned for today. Add a task above, or pick one below."}>
            {unplanned.length > 0 && !ui.search && <Unplanned tasks={unplanned} />}
          </TaskSection>
          <TaskSection title="Done today" zone="done" tasks={done} limit={3} empty="Drag a task here to complete it." />
          <TaskSection title="Coming up this week" zone="upcoming" tasks={upcoming} empty="Drag a task here to plan it for tomorrow." />
        </>
      )}
    </div>
  );
}
