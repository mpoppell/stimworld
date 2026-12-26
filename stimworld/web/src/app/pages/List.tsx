/* List (page)
   For: a List view: the tasks of the view, one headed list per group, in the view's order and with its filters.
   Remember: the grouping, order and filters are the view's table setup (state/task-table), so List and Table of one setup show the same tasks. */
import { TaskSection } from "../organisms/TaskSection";
import { taskGroups, taskRows } from "../state/task-table";
import { useStore } from "../state/store";
import styles from "./List.module.css";

export function List() {
  useStore();
  const groups = taskGroups(taskRows());
  return (
    <div className={styles.page}>
      {groups.map((g) => <TaskSection key={g.name} title={g.name || "Tasks"} tasks={g.tasks} zone={g.zone} />)}
      {!groups.length && <TaskSection title="Tasks" tasks={[]} empty="No tasks in this view." />}
    </div>
  );
}
