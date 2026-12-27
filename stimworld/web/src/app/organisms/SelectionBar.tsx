/* SelectionBar (organism)
   For: the bar along the bottom while tasks are picked: "4 picked", and one change for them all: plan, unplan, stream, importance, focus, complete or archive.
   Remember: each button is one change to every picked task, one undo. An Assigned account changes only its own tasks, so it gets no Stream, Importance or Archive. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { SmallSelect } from "../atoms/SmallSelect";
import { mondayOf, todayIso } from "../state/dates";
import { IMPORTANCE } from "../state/names";
import { changeMany, clearPicks, picked } from "../state/selection";
import { useStore } from "../state/store";
import styles from "./SelectionBar.module.css";

export type SelectionBarProps = {
  /** Stream, Importance and Archive too: an Everything account. */
  everything: boolean;
};

export function SelectionBar({ everything }: SelectionBarProps) {
  const { S } = useStore();
  const [picking, setPicking] = useState(false);
  const n = picked().length;
  if (!n) return null;
  const streams = (S.streams ?? []).filter((s) => !s.archived).map((s) => [String(s.id), s.name] as const);
  return (
    <div className={styles.bar} role="toolbar" aria-label="Picked tasks">
      <span className={styles.count} aria-live="polite">{n} picked</span>
      <div className={styles.buttons}>
        <Button kind="tonal" size="small" icon="today" onClick={() => changeMany({ planned_day: todayIso() })}>Today</Button>
        <Button kind="tonal" size="small" icon="view_week" onClick={() => changeMany({ planned_week: mondayOf(todayIso()) })}>This week</Button>
        {picking
          ? <input type="date" className={styles.day} aria-label="Pick a day" autoFocus onBlur={() => setPicking(false)}
              onChange={(e) => { if (e.target.value) { setPicking(false); void changeMany({ planned_day: e.target.value }); } }} />
          : <Button kind="tonal" size="small" icon="event" onClick={() => setPicking(true)}>Pick a day</Button>}
        <Button kind="text" size="small" onClick={() => changeMany({ unplan: true })}>Unplan</Button>
        {everything && <SmallSelect label="Stream" value="" options={[["", "Stream…"], ...streams]} onPick={(id) => id && changeMany({ streams: [Number(id)] })} />}
        {everything && <SmallSelect label="Importance" value="" options={[["", "Importance…"], ...IMPORTANCE]} onPick={(v) => v && changeMany({ importance: v })} />}
        <Button kind="text" size="small" icon="center_focus_strong" onClick={() => changeMany({ focus: true })}>Focus</Button>
        <Button kind="text" size="small" icon="check" onClick={() => changeMany({ complete: true })}>Complete</Button>
        {everything && <Button kind="text" size="small" icon="archive" onClick={() => changeMany({ archive: true })}>Archive</Button>}
      </div>
      <IconButton icon="close" label="Clear" onClick={clearPicks} />
    </div>
  );
}
