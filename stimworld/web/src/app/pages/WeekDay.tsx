/* WeekDay (page)
   For: a day other than today on the Calendar's Day: its whole schedule beside its tasks, with the week's other tasks to drag in.
   Remember: its address is #/v/calendar/day/ and the day, such as #/v/calendar/day/2026-12-24. The page Day draws it, under its head. */
import { AddOnDay } from "../organisms/AddOnDay";
import { AnyDay } from "../organisms/AnyDay";
import { Schedule } from "../organisms/Schedule";
import { TaskSection } from "../organisms/TaskSection";
import { Unplanned } from "../organisms/Unplanned";
import { PlanningBoard } from "../organisms/PlanningBoard";
import { dayName, mondayOf, todayIso } from "../state/dates";
import { clearDay, fillDay, planningDay, stopPlanning, toFill } from "../state/planning";
import { useStore } from "../state/store";
import { weekTasks } from "../state/week";
import styles from "./WeekDay.module.css";

export function WeekDay({ day }: { day: string }) {
  const { ui } = useStore();
  const monday = mondayOf(day);
  const { onDay, anyDay, unplanned } = weekTasks(monday);
  const lists = (
    <>
      <TaskSection key={day} title="Planned" zone={`day:${day}`} tasks={onDay(day)} counted hide={{ day: true }} empty="Nothing planned. Drag a task here, or add one.">
        {day >= todayIso() && <AddOnDay day={day} />}
      </TaskSection>
      <AnyDay monday={monday} tasks={anyDay} wide />
      <Unplanned tasks={unplanned} />
    </>
  );
  if (planningDay(day)) return (
    <div className={styles.page}>
      <PlanningBoard title={`Plan ${dayName(day)}`} toFill={toFill(day).length} picking={Boolean(ui.planning?.pick)} schedule={<Schedule day={day} />}
        onFill={() => fillDay(day)} onClear={() => clearDay(day)} onDone={stopPlanning}>{lists}</PlanningBoard>
    </div>
  );
  return (
    <div className={styles.page}>
      <div className={styles.halves}>
        <Schedule day={day} />
        <div className={styles.tasks}>{lists}</div>
      </div>
    </div>
  );
}
