/* StreamColumn (organism)
   For: one stream on the Streams page: its tasks, and a place to drop others.
   Remember: a stream with nothing open is a StreamPill instead. On a phone this folds to its name. */
import type { KeyboardEvent, MouseEvent } from "react";
import { Button } from "../atoms/Button";
import { Dot } from "../atoms/Dot";
import { Hint } from "../atoms/Hint";
import { Icon } from "../atoms/Icon";
import { STREAM_LIMIT } from "../state/names";
import { addInStream } from "../state/quick";
import { useIsPhone } from "../state/screen";
import { changed, useStore } from "../state/store";
import type { Item, Stream } from "../state/types";
import { AddHere } from "./AddHere";
import styles from "./StreamColumn.module.css";
import { TaskList } from "./TaskList";

export function StreamColumn({ stream, tasks }: { stream: Stream; tasks: Item[] }) {
  const { S, ui } = useStore();
  const phone = useIsPhone();
  const open = tasks.filter((i) => i.status === "open"), done = tasks.filter((i) => i.status === "done");
  const folded = phone && !ui.openStreams?.[stream.id], all = ui.showAll[stream.id], more = open.length - STREAM_LIMIT;
  const fold = () => { ui.openStreams = { ...ui.openStreams, [stream.id]: folded }; changed(); };
  const status = stream.todo_entity ? S.todo_status?.[stream.todo_entity] : undefined;
  const folds = phone ? {
    role: "button", tabIndex: 0, "aria-expanded": !folded,
    onClick: (e: MouseEvent) => { if (!(e.target as Element).closest("button")) fold(); },
    onKeyDown: (e: KeyboardEvent) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); fold(); } },
  } : {};
  return (
    <section className={`${styles.stream} ${folded ? styles.folded : ""}`} aria-label={stream.name} data-zone={`stream:${stream.id}`}
      onContextMenu={(e) => { e.preventDefault(); addInStream(stream); }}>
      <header {...folds}>
        <Dot colour={stream.color} size={12} />
        <h3>{stream.name}</h3>
        <span className={styles.count}>{open.length ? `${open.length} open` : ""}</span>
        <span onClick={(e) => e.stopPropagation()}><AddHere zone={`stream:${stream.id}`} label={`Add to ${stream.name}`} /></span>
        {phone && <Icon name={folded ? "expand_more" : "expand_less"} />}
      </header>
      {!folded && stream.todo_entity && (
        <div className={`${styles.linked} ${status && !status.ok ? styles.bad : ""}`}>
          <Icon name="sync" size={16} />{status && !status.ok ? status.error : `Kept in step with ${stream.todo_entity}`}
        </div>
      )}
      <TaskList look="column" hide={{ stream: true }} tasks={folded ? [] : [...(all ? open : open.slice(0, STREAM_LIMIT)), ...done]} />
      {!folded && !tasks.length && <Hint kind="drop" size="card">Nothing open. Drag a task here to move it to this stream.</Hint>}
      {!folded && more > 0 && <Button kind="text" onClick={() => { ui.showAll[stream.id] = !all; changed(); }}>{all ? "Show fewer" : `Show ${more} more`}</Button>}
    </section>
  );
}
