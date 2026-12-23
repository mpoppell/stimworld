/* StreamPill (organism)
   For: a stream with nothing open, on one line: still a place to drop a task or add one.
   Remember: it holds an empty list, because that's what the drag code drops into. */
import { addInStream } from "../../old/doors.js";
import { Dot } from "../atoms/Dot";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import type { Stream } from "../state/types";
import styles from "./StreamPill.module.css";
import { TaskList } from "./TaskList";

export function StreamPill({ stream }: { stream: Stream }) {
  return (
    <section className={styles.pill} aria-label={`${stream.name}, nothing open`} data-zone={`stream:${stream.id}`} title={`Drag a task here to move it to ${stream.name}`}>
      <Dot colour={stream.color} size={10} />
      <span>{stream.name}</span>
      {stream.todo_entity && <span className={styles.sync} title={`Kept in step with ${stream.todo_entity}`}><Icon name="sync" size={16} /></span>}
      <IconButton icon="add" size={36} label={`Add a task to ${stream.name}`} onClick={() => addInStream(stream)} />
      <TaskList tasks={[]} />
    </section>
  );
}
