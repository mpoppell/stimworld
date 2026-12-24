/* WeekDay (page)
   For: one day: its whole schedule beside its tasks, with the week's other tasks to drag in.
   Remember: its address is #/week/ and the day, such as #/week/2026-12-24. The page Week draws it. */
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { Tag } from "../atoms/Tag";
import { PageHead } from "../molecules/PageHead";
import { AddOnDay } from "../organisms/AddOnDay";
import { AnyDay } from "../organisms/AnyDay";
import { Schedule } from "../organisms/Schedule";
import { TaskSection } from "../organisms/TaskSection";
import { Unplanned } from "../organisms/Unplanned";
import { dayName, longDay, mondayOf, todayIso } from "../state/dates";
import { useStore } from "../state/store";
import { dayBeside, openDay, weekTasks } from "../state/week";
import styles from "./WeekDay.module.css";

export function WeekDay({ day }: { day: string }) {
  useStore();
  const monday = mondayOf(day), today = day === todayIso(), name = dayName(day);
  const { onDay, anyDay, unplanned } = weekTasks(monday);
  return (
    <div className={styles.page}>
      <PageHead title={longDay(day)} note={today ? <Tag>Today</Tag> : ["Tomorrow", "Yesterday"].includes(name) && name}
        back={<Button kind="text" icon="arrow_back" onClick={() => { location.hash = "#/week"; }}>Week</Button>}>
        <IconButton icon="chevron_left" label="Previous day" onClick={() => openDay(dayBeside(day, -1))} />
        {!today && <Button kind="text" onClick={() => openDay(todayIso())}>Today</Button>}
        <IconButton icon="chevron_right" label="Next day" onClick={() => openDay(dayBeside(day, 1))} />
      </PageHead>
      <div className={styles.halves}>
        <Schedule day={day} />
        <div className={styles.tasks}>
          <TaskSection key={day} title="Planned" zone={`day:${day}`} tasks={onDay(day)} counted hide={{ day: true }} empty="Nothing planned. Drag a task here, or add one.">
            {day >= todayIso() && <AddOnDay day={day} />}
          </TaskSection>
          <AnyDay monday={monday} tasks={anyDay} wide />
          <Unplanned tasks={unplanned} />
        </div>
      </div>
    </div>
  );
}
