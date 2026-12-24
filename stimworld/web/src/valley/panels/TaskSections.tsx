/* TaskSections (panel)
   For: today's tasks, in the same sections as Today in Stimworld: Focus, Schedule, Carried over, Also today, Done today and Coming up.
   Remember: a section with nothing in it doesn't show. */
import type { ReactNode } from "react";
import { useValley } from "../world/changes";
import { ctx, FOLD, shift } from "../world/chosen";
import { DATA } from "../world/day";
import { select } from "../world/select";
import type { Task } from "../world/types";
import { TaskLine } from "../molecules/TaskLine";
import { act } from "./act";
import styles from "./TaskSections.module.css";

const lines = (tasks: Task[], quiet = false) => (
  <ul>{tasks.map((t) => <TaskLine key={t.id} task={t} quiet={quiet} onShift={shift?.id === t.id} onOpen={select} onTick={act} />)}</ul>
);

/** A section you open yourself. It stays as you left it while you look at something else. */
function Fold({ name, title, children }: { name: string; title: string; children: ReactNode }) {
  return <details className={styles.fold} data-fold={name} open={FOLD[name]} onToggle={(e) => { FOLD[name] = e.currentTarget.open; }}><summary>{title}</summary>{children}</details>;
}

export function TaskSections() {
  useValley();
  const mine = DATA.tasks.filter((t) => ctx === "both" || t.ctx === ctx), todo = mine.filter((t) => t.stage !== "built" && !t.focus), done = mine.filter((t) => t.stage === "built");
  const focus = mine.filter((t) => t.focus && t.stage !== "built"), carried = todo.filter((t) => t.carried), rest = todo.filter((t) => !t.carried);
  const meetings = (DATA.meetings || []).filter((m) => ctx === "both" || !m.ctx || m.ctx === ctx), soon = (DATA.upcoming || []).filter((u) => ctx === "both" || u.ctx === ctx);
  return (
    <div className={styles.sections}>
      {focus.length > 0 && <><h3>Focus</h3>{lines(focus)}</>}
      {meetings.length > 0 && <><h3>Schedule</h3>
        <ul className={styles.meetings}>
          {meetings.map((m, n) => (
            <li key={n} className={m.now ? styles.now : m.past ? styles.past : ""} data-now={m.now || undefined}>
              <b>{m.at}</b><span>{m.title}{m.until && <small>until {m.until}{m.now ? ", on now" : ""}</small>}</span>
            </li>
          ))}
        </ul></>}
      {carried.length > 0 && <><h3>Carried over</h3>{lines(carried)}</>}
      {rest.length > 0 && <><h3>{focus.length ? "Also today" : "Today"}</h3>{lines(rest)}</>}
      {!focus.length && !todo.length && (
        <p>{done.length ? "All done for today." : `Nothing on Today${ctx !== "both" ? ` for ${ctx}` : ""} yet.`} Plan tasks in Stimworld: each one you finish earns supplies to build with.</p>
      )}
      {done.length > 0 && <Fold name="done" title={`Done today (${done.length})`}>{lines(done, true)}</Fold>}
      {soon.length > 0 && <Fold name="soon" title={`Coming up this week (${soon.length})`}>
        <ul className={styles.soon}>{soon.map((u) => <li key={u.id}><span>{u.title}<small>{u.day}{u.stream ? `, ${u.stream}` : ""}</small></span></li>)}</ul>
      </Fold>}
    </div>
  );
}
