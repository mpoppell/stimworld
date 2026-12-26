/* Streams (page)
   For: every stream side by side, with its tasks.
   Remember: a stream with nothing open shrinks to a line underneath, and can still take a task. Table shows them all as TaskTable; this device keeps which. */
import { Icon } from "../atoms/Icon";
import { Segments } from "../atoms/Segments";
import { TaskTable } from "../organisms/TaskTable";
import { ViewsMenu } from "../organisms/ViewsMenu";
import { StreamColumn } from "../organisms/StreamColumn";
import { StreamPill } from "../organisms/StreamPill";
import { TaskSection } from "../organisms/TaskSection";
import { visibleItems } from "../state/filters";
import { label } from "../state/names";
import { saved } from "../state/saved";
import { useIsPhone } from "../state/screen";
import { taskViews } from "../state/task-views";
import { changed, ui, useStore } from "../state/store";
import styles from "./Streams.module.css";

const SHOWN = [{ value: "list", text: "List", icon: "view_kanban" }, { value: "table", text: "Table", icon: "table_rows" }];
const showAs = (look: string) => { ui.streamsAs = look; saved.set("sw-streams-as", look); changed(); };

export function Streams() {
  const { S } = useStore();
  const { context } = S.context;
  const phone = useIsPhone();
  ui.streamsAs ??= saved.get("sw-streams-as", "list");
  const pick = <><Segments label="Show as" size={phone ? "small" : "normal"} choices={SHOWN} value={ui.streamsAs} onPick={showAs} /><ViewsMenu views={taskViews} /></>;
  if (ui.streamsAs === "table") return (
    <div className={styles.page}>
      {!phone && <div className={styles.head}>{pick}</div>}
      <TaskTable lead={phone && pick} />
    </div>
  );
  const items = visibleItems(), loose = items.filter((i) => !i.streams.length);
  return (
    <div>
      <div className={styles.head}>{pick}</div>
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
