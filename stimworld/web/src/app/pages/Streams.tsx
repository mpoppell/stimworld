/* Streams (page)
   For: every stream side by side, with its tasks.
   Remember: Columns puts them by stream, importance or status, and the chips show only what matches them all (state/board). A stream with nothing open shrinks to a line underneath, and can still take a task. The Table tab shows them all as TaskTable instead (ui.streamsAs, set by the tab). */
import { Chip } from "../atoms/Chip";
import { Icon } from "../atoms/Icon";
import { Segments } from "../atoms/Segments";
import { BoardColumn } from "../organisms/BoardColumn";
import { TaskTable } from "../organisms/TaskTable";
import { StreamColumn } from "../organisms/StreamColumn";
import { StreamPill } from "../organisms/StreamPill";
import { TaskSection } from "../organisms/TaskSection";
import { BOARD_BY, BOARD_CHIPS, type BoardBy, boardBy, boardColumns, chipsMatch, chipsOn, setBoardBy, toggleChip } from "../state/board";
import { visibleItems } from "../state/filters";
import { label } from "../state/names";
import { ui, useStore } from "../state/store";
import styles from "./Streams.module.css";


export function Streams() {
  const { S } = useStore();
  const { context } = S.context;
  if (ui.streamsAs === "table") return <div className={styles.page}><TaskTable /></div>;
  const items = visibleItems().filter(chipsMatch), loose = items.filter((i) => !i.streams.length), by = boardBy(), on = chipsOn();
  const tools = (
    <div className={styles.tools}>
      <Segments label="Columns" size="small" value={by} onPick={(v) => setBoardBy(v as BoardBy)} choices={BOARD_BY.map(([value, text]) => ({ value, text }))} />
      <div className={styles.chips} role="group" aria-label="Show only">
        {BOARD_CHIPS.map(([key, text]) => <Chip key={key} pressed={on.includes(key)} onClick={() => toggleChip(key)}>{text}</Chip>)}
      </div>
    </div>
  );
  if (by !== "stream") {
    return (
      <div>
        {tools}
        <div className={styles.board}>{boardColumns(by, items.filter((i) => i.status === "open")).map((c) => <BoardColumn key={c.key} column={c} />)}</div>
      </div>
    );
  }
  return (
    <div>
      {tools}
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
