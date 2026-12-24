/* TaskList (organism)
   For: a list of tasks that can be opened, finished, timed, dragged and swiped.
   Remember: to let tasks be dropped here, put it straight inside an element with data-zone, which says where they land. */
import type { PointerEvent } from "react";
import { openTask } from "../../old/doors.js";
import { type RowLook, TaskRow } from "../molecules/TaskRow";
import { act } from "../state/api";
import { dragStart, nudge } from "../state/drag";
import { type Hide, taskFacts } from "../state/facts";
import { marker } from "../state/filters";
import { safeHref } from "../state/links";
import { touchRow } from "../state/row-swipe";
import { useStore } from "../state/store";
import { addToToday, closeTask, completeTask, originalLink, restoreTask } from "../state/tasks";
import { isTiming, startTimer } from "../state/timer";
import type { Item } from "../state/types";
import styles from "./TaskList.module.css";

export type TaskListProps = {
  tasks: Item[];
  look?: RowLook;
  /** Facts this list already makes plain. */
  hide?: Hide;
  /** Leave out the button that starts the timer. */
  noTimer?: boolean;
  /** Offer to put each task on today. */
  addToday?: boolean;
};

export function TaskList({ tasks, look = "list", hide, noTimer, addToday }: TaskListProps) {
  const { ui } = useStore();
  const press = (item: Item) => (e: PointerEvent<HTMLLIElement>) => {
    const onHandle = (e.target as Element).closest("[data-handle]");
    if (e.pointerType === "touch" && !onHandle) touchRow(e.nativeEvent, e.currentTarget, item);
    else if (item.status === "open") dragStart(e.nativeEvent, e.currentTarget, item);
  };
  return (
    <ul className={`${styles.list} ${styles[look] ?? ""}`} data-tasks>
      {tasks.map((item) => {
        const open = item.status === "open", timing = isTiming(item);
        return (
          <TaskRow key={item.id} id={item.id} title={item.title} facts={taskFacts(item, hide)} marker={marker(item)} look={look}
            done={item.status === "done"} selected={ui.openId === item.id} timing={timing} movable={open && ui.sort === "mine"}
            original={originalLink(item)} closeLabel={item.link_app === "Wellbeing" ? `Close ${item.title} (Wellbeing counts a dose as skipped)` : undefined}
            onOpen={(e) => {
              const link = "button" in e && (e.ctrlKey || e.metaKey) ? safeHref(item.link) : null;
              if (link) window.open(link, "_blank", "noopener"); else openTask(item.id);
            }}
            onTick={() => (item.status === "done" ? restoreTask(item) : completeTask(item))}
            onTimer={open && !noTimer ? () => (timing ? act("POST", "api/timer/pause") : startTimer("pomodoro", item.id)) : undefined}
            onAddToday={addToday ? () => addToToday(item) : undefined}
            onClose={item.link_app && open ? () => closeTask(item) : undefined}
            onMove={(direction, row) => nudge(item, direction, row)} onPointerDown={press(item)} />
        );
      })}
    </ul>
  );
}
