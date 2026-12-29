/* TaskList (organism)
   For: a list of tasks that can be opened, finished, timed, dragged and swiped.
   Remember: to let tasks be dropped here, put it straight inside an element with data-zone, which says where they land. */
import type { PointerEvent } from "react";
import { isPicked, pick, picked } from "../state/selection";
import { openTask } from "../state/sheet";
import { type RowLook, TaskRow } from "../molecules/TaskRow";
import { act } from "../state/api";
import { dragStart, nudge } from "../state/drag";
import { pickToPlace } from "../state/planning";
import { dueDay } from "../state/dates";
import { type Fact, type Hide, taskFacts } from "../state/facts";
import { marker } from "../state/filters";
import { touchRow } from "../state/row-swipe";
import { useStore } from "../state/store";
import { addToToday, closeTask, completeTask, moveToTomorrow, originalLink, restoreTask } from "../state/tasks";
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
  /** Offer to move each open task to tomorrow, as on Today. */
  tomorrow?: boolean;
  /** Rows show their buttons only on hover or focus (molecules/TaskRow). */
  calm?: boolean;
  /** The day the list is on, in Month: tasks due then get a flag. */
  day?: string;
  /** A colour for each task's edge, such as its stream's. */
  colourOf?: (item: Item) => string | undefined;
};

/** In Month, only a flag for a task due on that day. */
const monthFacts = (item: Item, day?: string): Fact[] => (day && item.due && dueDay(item.due) === day ? [{ text: "", icon: "flag", kind: "urgent", title: `Due: ${item.title}` }] : []);

export function TaskList({ tasks, look = "list", hide, noTimer, addToday, tomorrow, calm, day, colourOf }: TaskListProps) {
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
          <TaskRow key={item.id} id={item.id} title={item.title} facts={look === "month" ? monthFacts(item, day) : taskFacts(item, hide)} marker={marker(item)} colour={colourOf?.(item)} look={look}
            done={item.status === "done"} selected={ui.openId === item.id} timing={timing} movable={open && ui.sort === "mine"}
            original={originalLink(item)} closeLabel={item.link_app === "Wellbeing" ? `Close ${item.title} (Wellbeing counts a dose as skipped)` : undefined}
            picked={isPicked(item.id) || ui.planning?.pick === item.id}
            onOpen={(e) => {
              if (ui.planning && open) { pickToPlace(item.id); return; }  // planning a day: a tap picks it, a tap on the day gives it that time
              const mouse = "button" in e, shift = mouse && e.shiftKey;
              if ((mouse && (e.ctrlKey || e.metaKey)) || shift || picked().length) pick(item.id, { shift }, tasks.map((t) => t.id));  // picking several
              else openTask(item.id);
            }}
            onTick={() => (item.status === "done" ? restoreTask(item) : completeTask(item))}
            onTimer={open && !noTimer ? () => (timing ? act("POST", "api/timer/pause") : startTimer("pomodoro", item.id)) : undefined}
            onAddToday={addToday ? () => addToToday(item) : undefined}
            onTomorrow={tomorrow && open ? () => moveToTomorrow(item) : undefined} calm={calm}
            onClose={item.link_app && open ? () => closeTask(item) : undefined}
            onMove={(direction, row) => nudge(item, direction, row)} onPointerDown={press(item)} />
        );
      })}
    </ul>
  );
}
