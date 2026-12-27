/* TriageCard (organism)
   For: one new task in the Inbox, with what to do with it: plan it (Today, This week, Pick a day, Someday), set its stream, importance and focus, or Done, Not mine or Later.
   Remember: a stream, importance or focus change keeps it here; `onDecide` is given the choice that takes it out, and the page moves on. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { SmallSelect } from "../atoms/SmallSelect";
import { act } from "../state/api";
import { dueDay, longDay, todayIso } from "../state/dates";
import { taskFacts } from "../state/facts";
import type { Choice } from "../state/inbox";
import { IMPORTANCE } from "../state/names";
import { useStore } from "../state/store";
import { originalLink } from "../state/tasks";
import type { Item } from "../state/types";
import styles from "./TriageCard.module.css";

export type TriageCardProps = {
  item: Item;
  /** "2 of 7". */
  place?: string;
  onDecide: (choice: Choice | "done", day?: string) => void;
};

export function TriageCard({ item, place, onDecide }: TriageCardProps) {
  const { S } = useStore();
  const [picking, setPicking] = useState(false);
  const link = originalLink(item), due = item.due && dueDay(item.due);
  const streams = S.streams.filter((s) => !s.archived).map((s) => [String(s.id), s.name] as const);
  const change = (body: object) => act("PATCH", `api/items/${item.id}`, body);
  return (
    <article className={styles.card} aria-label={item.title}>
      {place && <span className={styles.place}>{place}</span>}
      <h2 className={styles.title}>{item.title}</h2>
      <div className={styles.facts}>
        {taskFacts(item, { day: true }).map((f, n) => <span key={n} title={f.title || undefined}>{f.text}</span>)}
        {due && <span className={styles.due}>Due {longDay(due)}</span>}
        {link && <a href={link.href} target={link.target} rel="noopener noreferrer">{link.label}</a>}
      </div>
      {item.description && <p className={styles.notes}>{item.description}</p>}

      <section className={styles.group} aria-label="Plan">
        <Button kind="filled" icon="today" onClick={() => onDecide("today")}>Today</Button>
        <Button kind="tonal" icon="view_week" onClick={() => onDecide("week")}>This week</Button>
        {picking
          ? <input type="date" className={styles.day} aria-label="Pick a day" min={todayIso()} autoFocus
              onChange={(e) => e.target.value && onDecide("day", e.target.value)} />
          : <Button kind="tonal" icon="event" onClick={() => setPicking(true)}>Pick a day</Button>}
        <Button kind="text" onClick={() => onDecide("someday")}>Someday</Button>
      </section>

      <section className={styles.group} aria-label="Sort">
        <SmallSelect label="Stream" value={String(item.primary_stream_id ?? "")} options={streams} onPick={(id) => change({ streams: [Number(id)] })} />
        <SmallSelect label="Importance" value={item.importance} options={IMPORTANCE} onPick={(importance) => change({ importance })} />
        <Button kind={item.focus ? "tonal" : "outlined"} icon="center_focus_strong" onClick={() => act("POST", `api/items/${item.id}/markers`, { focus: !item.focus })}>
          Focus
        </Button>
      </section>

      <section className={styles.group} aria-label="Or">
        <Button kind="text" icon="check" onClick={() => onDecide("done")}>Done</Button>
        <Button kind="text" icon="block" onClick={() => onDecide("not-mine")}>Not mine</Button>
        <Button kind="text" icon="schedule" onClick={() => onDecide("later")}>Later</Button>
      </section>
    </article>
  );
}
