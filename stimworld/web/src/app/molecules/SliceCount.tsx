/* SliceCount (molecule)
   For: how many Asana tasks the choices would bring in, why, and a few of them.
   Remember: it's read out as it changes. "short" is one line, for a step that's about something else. */
import { ago } from "../state/dates";
import type { AsanaPreview } from "../state/asana";
import styles from "./SliceCount.module.css";

const WHY: Record<string, string> = { recent: "changed lately", due: "due soon", tag: "tagged", all: "as open tasks", dependency: "in the way of another" };

export function SliceCount({ preview: p, short }: { preview: AsanaPreview; short?: boolean }) {
  if (short) return <div className={styles.box} aria-live="polite"><p><b>{p.bringing}</b> of {p.open} open tasks would come in.</p></div>;
  const why = Object.entries(p.by_reason).map(([reason, n]) => `${n} ${WHY[reason] ?? `by ${reason}`}`).join(", ");
  const more = [p.subtasks_inside > 0 && `${p.subtasks_inside} subtasks inside them.`, p.over_cap > 0 && `${p.over_cap} more match but are over your limit.`, why && `Why: ${why}.`].filter(Boolean);
  return (
    <div className={styles.box} aria-live="polite">
      <div className={styles.count}>{p.bringing}<small> of {p.open} open tasks would come in</small></div>
      {more.length > 0 && <p>{more.join(" ")}</p>}
      {p.sample.length > 0 && (
        <ul>{p.sample.map((t, n) => (
          <li key={n}>{t.title}<small> · {[...t.fields.map(([name, value]) => `${name} ${value}`), t.project, t.modified && `updated ${ago(t.modified)}`].filter(Boolean).join(", ")}</small></li>
        ))}</ul>
      )}
    </div>
  );
}
