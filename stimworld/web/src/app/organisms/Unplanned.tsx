/* Unplanned (organism)
   For: the open tasks with no day and no week, under the Week page. Dropping one here takes it off the plan.
   Remember: Today has its own way to these, "Add from unplanned". */
import type { Item } from "../state/types";
import { TaskSection } from "./TaskSection";
import styles from "./Unplanned.module.css";

export function Unplanned({ tasks }: { tasks: Item[] }) {
  return (
    <div className={styles.unplanned}>
      <TaskSection title="Not planned yet" zone="unplanned" tasks={tasks} limit={15} counted look="bare" empty="Everything open is planned. Drag a task here to unplan it." />
    </div>
  );
}
