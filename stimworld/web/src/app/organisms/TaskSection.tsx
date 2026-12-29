/* TaskSection (organism)
   For: a titled list of tasks on a page, such as Focus or Coming up this week.
   Remember: with a `zone`, tasks can be dropped here, and what that does is in state/drag and state/drop. */
import type { ReactNode } from "react";
import { Button } from "../atoms/Button";
import { Hint } from "../atoms/Hint";
import { SectionTitle } from "../atoms/SectionTitle";
import { changed, useStore } from "../state/store";
import type { Item } from "../state/types";
import { AddHere } from "./AddHere";
import styles from "./TaskSection.module.css";
import { TaskList } from "./TaskList";

export type TaskSectionProps = {
  title: string;
  tasks: Item[];
  /** What to say when there are none. */
  empty?: string;
  zone?: string;
  /** Show this many, with a button for the rest. */
  limit?: number;
  /** Say how many there are, even when they all show. */
  counted?: boolean;
  hide?: Parameters<typeof TaskList>[0]["hide"];
  look?: Parameters<typeof TaskList>[0]["look"];
  /** Offer to move each task to tomorrow. */
  tomorrow?: boolean;
  /** A + beside the title that puts a task here, new or one you have (organisms/AddHere). */
  add?: { zone: string; label: string };
  /** Rows show their buttons only on hover or focus, as while planning (on touch screens they always show). */
  calm?: boolean;
  children?: ReactNode;
};

export function TaskSection({ title, tasks, empty = "Nothing here.", zone, limit = Infinity, counted, hide, look, tomorrow, add, calm, children }: TaskSectionProps) {
  const { ui } = useStore();
  const key = `section:${zone}`;
  const long = tasks.length > limit, all = !long || ui.showAll[key];
  return (
    <section data-zone={zone}>
      <div className={styles.head}>
        <SectionTitle>{long || (counted && tasks.length) ? `${title} (${tasks.length})` : title}</SectionTitle>
        {add && <AddHere zone={add.zone} label={add.label} />}
      </div>
      {(tasks.length > 0 || zone) && <TaskList tasks={all ? tasks : tasks.slice(0, limit)} hide={hide} look={look} tomorrow={tomorrow} calm={calm} />}
      {!tasks.length && <Hint kind={zone ? "drop" : "plain"}>{empty}</Hint>}
      {long && (
        <Button kind="text" onClick={() => { ui.showAll[key] = !all; changed(); }}>{all ? "Show fewer" : `Show ${tasks.length - limit} more`}</Button>
      )}
      {children}
    </section>
  );
}
