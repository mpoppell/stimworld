/* TaskLine (molecule)
   For: one task in today's list, with a round button to finish or reopen it.
   Remember: it's a list item, so it goes in a <ul>. */
import type { Task } from "../world/types";
import { STAGE } from "../world/day";
import { PlaceLine } from "./PlaceLine";
import styles from "./TaskLine.module.css";

export type TaskLineProps = {
  task: Task;
  /** The 25 minutes on this task are running. */
  onShift?: boolean;
  /** Greyed, in the list of what's done. */
  quiet?: boolean;
  onOpen: (placeKey: string) => void;
  onTick: (what: "done" | "reopen", id: number) => void;
};

export function TaskLine({ task: t, onShift, quiet, onOpen, onTick }: TaskLineProps) {
  const done = t.stage === "built";
  const about = [t.stream, done ? "done" : STAGE[t.stage].toLowerCase(), t.overdue && "overdue", t.waiting && `waiting on ${t.waiting}`, onShift && "shift on"].filter(Boolean).join(", ");
  return (
    <li className={styles.row}>
      <button type="button" className={`${styles.tick} ${done ? styles.on : ""}`} {...{ [done ? "data-undo" : "data-done"]: t.id }}
        aria-label={`${done ? "Reopen" : "Finish"} ${t.title}`} onClick={() => onTick(done ? "reopen" : "done", t.id)}>
        <span aria-hidden="true">{done ? "✓" : ""}</span>
      </button>
      <PlaceLine title={t.title} about={about} placeKey={`task:${t.id}`} onOpen={onOpen} end={t.focus ? "star" : undefined} done={quiet} />
    </li>
  );
}
