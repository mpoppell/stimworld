/* AnyDay (organism)
   For: the week's tasks that aren't for a set day. Tasks can be dropped here.
   Remember: it sits beside the days on Week, and is wide, with timer buttons, beside one day. */
import { Hint } from "../atoms/Hint";
import type { Item } from "../state/types";
import styles from "./AnyDay.module.css";
import { TaskList } from "./TaskList";

export type AnyDayProps = { monday: string; tasks: Item[]; wide?: boolean };

export function AnyDay({ monday, tasks, wide }: AnyDayProps) {
  return (
    <section className={`${styles.any} ${wide ? styles.wide : ""}`} data-zone={`week:${monday}`} aria-label="Any day this week">
      <header><span>Any day this week</span><small>{tasks.length || ""}</small></header>
      <TaskList look={wide ? "wideDay" : "day"} tasks={tasks} noTimer={!wide} />
      {!tasks.length && <Hint kind="drop" size="small">For this week, not a set day</Hint>}
    </section>
  );
}
