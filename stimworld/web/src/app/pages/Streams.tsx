/* Streams (page)
   For: every stream side by side, with its tasks.
   Remember: a stream with nothing open shrinks to a line underneath, and can still take a task. The Table tab shows them all as TaskTable instead (ui.streamsAs, set by the tab). */
import { Icon } from "../atoms/Icon";
import { TaskTable } from "../organisms/TaskTable";
import { StreamColumn } from "../organisms/StreamColumn";
import { StreamPill } from "../organisms/StreamPill";
import { TaskSection } from "../organisms/TaskSection";
import { visibleItems } from "../state/filters";
import { label } from "../state/names";
import { ui, useStore } from "../state/store";
import styles from "./Streams.module.css";


export function Streams() {
  const { S } = useStore();
  const { context } = S.context;
  if (ui.streamsAs === "table") return <div className={styles.page}><TaskTable /></div>;
  const items = visibleItems(), loose = items.filter((i) => !i.streams.length);
  return (
    <div>
      {(context === "both" ? ["home", "work"] as const : [context]).map((side) => {
        const streams = S.streams.filter((s) => s.context === side && !s.archived);
        const tasksIn = new Map(streams.map((s) => [s, items.filter((i) => i.streams.includes(s.id))]));
        const busy = streams.filter((s) => tasksIn.get(s)!.length), quiet = streams.filter((s) => !tasksIn.get(s)!.length);
        return (
          <div key={side} className={styles.side}>
            {context === "both" && <h2 className={`${styles.name} ${styles[side]}`}><Icon name={side} />{label(side)}</h2>}
            {busy.length > 0 && <div className={styles.board}>{busy.map((s) => <StreamColumn key={s.id} stream={s} tasks={tasksIn.get(s)!} />)}</div>}
            {quiet.length > 0 && (
              <div className={styles.quiet}>
                <span>{busy.length ? "Nothing open in" : "Nothing open yet in"}</span>
                {quiet.map((s) => <StreamPill key={s.id} stream={s} />)}
              </div>
            )}
          </div>
        );
      })}
      {loose.length > 0 && <TaskSection title="Without a stream" tasks={loose} hide={{ stream: true }} />}
    </div>
  );
}
