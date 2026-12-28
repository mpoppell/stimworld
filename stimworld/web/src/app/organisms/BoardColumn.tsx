/* BoardColumn (organism)
   For: one column of the Board by importance or status: its open tasks, and a place to drop others, which takes on the column's importance or status.
   Remember: columns by stream are StreamColumn. A long column shows the first few and a Show more. */
import { Button } from "../atoms/Button";
import { Hint } from "../atoms/Hint";
import { STREAM_LIMIT } from "../state/names";
import { changed, useStore } from "../state/store";
import type { BoardColumn as Column } from "../state/board";
import styles from "./BoardColumn.module.css";
import { TaskList } from "./TaskList";

export function BoardColumn({ column }: { column: Column }) {
  const { ui } = useStore();
  const open = column.tasks.filter((i) => i.status === "open"), all = ui.showAll[column.zone], more = open.length - STREAM_LIMIT;
  return (
    <section className={styles.column} aria-label={column.title} data-zone={column.zone}>
      <header>
        <h3>{column.title}</h3>
        <span className={styles.count}>{open.length ? `${open.length} open` : ""}</span>
      </header>
      <TaskList look="column" tasks={all ? open : open.slice(0, STREAM_LIMIT)} />
      {!open.length && <Hint kind="drop" size="card">Nothing here. Drag a task here to make it {column.title.toLowerCase()}.</Hint>}
      {more > 0 && <Button kind="text" onClick={() => { ui.showAll[column.zone] = !all; changed(); }}>{all ? "Show fewer" : `Show ${more} more`}</Button>}
    </section>
  );
}
