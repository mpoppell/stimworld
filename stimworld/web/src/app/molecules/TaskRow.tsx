/* TaskRow (molecule)
   For: one task in a list: its tick, title, facts and buttons.
   Remember: it only shows what it's given. TaskList reads the task and says what each press does.
   Dragging finds rows by data-id, data-done and data-handle (see state/drag), so keep those. */
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { Dot } from "../atoms/Dot";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Tick } from "../atoms/Tick";
import type { Fact } from "../state/facts";
import type { Original } from "../state/tasks";
import styles from "./TaskRow.module.css";

/** Where it is: a list, a stream's column, the wall, a day in Week, a list with no background, or a day in Month (one line: no tick or buttons). */
export type RowLook = "list" | "column" | "wall" | "day" | "wideDay" | "bare" | "month";
export type TaskRowProps = {
  id: number;
  title: string;
  facts?: Fact[];
  /** Which marker colours its edge, such as "focus". */
  marker?: string;
  /** A colour for its edge in place of the marker's, such as its stream's. */
  colour?: string;
  look?: RowLook;
  done?: boolean;
  /** Its sheet is open. */
  selected?: boolean;
  /** Picked, with others, to change together. */
  picked?: boolean;
  /** The timer is running on it. */
  timing?: boolean;
  /** Show the handle for dragging. */
  movable?: boolean;
  original?: Original | null;
  onOpen?: (e: MouseEvent | KeyboardEvent) => void;
  onTick?: () => void;
  onTimer?: () => void;
  onAddToday?: () => void;
  /** On Today: move it to tomorrow. */
  onTomorrow?: () => void;
  /** For a task another app sent: closes it there too. */
  onClose?: () => void;
  closeLabel?: string;
  onMove?: (direction: -1 | 1, row: HTMLElement) => void;
  onPointerDown?: (e: PointerEvent<HTMLLIElement>) => void;
  /** Its buttons show only on hover or focus, as while planning; on touch screens they always show. */
  calm?: boolean;
};

function FactText({ kind, icon, dot, title, text }: Fact) {
  return (
    <span className={kind && styles[kind]} title={title || undefined}>
      {icon && <Icon name={icon} size={kind === "place" ? 14 : 16} />}
      {dot && <Dot colour={dot} />}
      {text}
    </span>
  );
}

export function TaskRow({
  id, title, facts = [], marker, colour, look = "list", done = false, selected, picked, timing = false, movable, original, closeLabel, onOpen, onTick, onTimer,
  onAddToday, onTomorrow, onClose, onMove, onPointerDown, calm,
}: TaskRowProps) {
  const size = look === "day" || look === "wideDay" ? 28 : 40;
  const click = (e: MouseEvent<HTMLLIElement>) => {
    const onPart = (e.target as Element).closest("button, a, [data-handle]");
    if (!onPart && !e.currentTarget.dataset.dragged) onOpen?.(e);
  };
  const key = (e: KeyboardEvent<HTMLLIElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter") onOpen?.(e);
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); onMove?.(e.key === "ArrowUp" ? -1 : 1, e.currentTarget); }
  };
  return (
    <li className={[styles.row, styles[look], done && styles.done, selected && styles.selected, picked && styles.picked, timing && styles.timing, calm && styles.calm].filter(Boolean).join(" ")}
      data-picked={picked || undefined} aria-label={picked ? `${title} (picked)` : undefined}
      data-id={id} data-done={done || undefined} tabIndex={0} onClick={click} onKeyDown={key} onPointerDown={onPointerDown}>
      <span className={`${styles.edge} ${marker ? styles[marker] ?? "" : ""}`} style={colour ? { background: colour } : undefined} />
      {look !== "month" && <Tick done={done} label={done ? `Restore ${title}` : `Complete ${title}`} onClick={onTick}
        size={look === "wall" ? "large" : size === 28 ? "narrow" : "normal"} />}
      <div className={styles.body}>
        <div className={styles.title}>{title}</div>
        {facts.length > 0 && <div className={styles.facts}>{facts.map((fact, n) => <FactText key={n} {...fact} />)}</div>}
      </div>
      {look !== "wall" && look !== "month" && (
        <span className={styles.buttons}>
          {onAddToday && <IconButton icon="playlist_add" label={`Add ${title} to today`} kind="accent" size={size} onClick={onAddToday} />}
          {original && <IconButton icon="open_in_new" label={original.label} aria-label={`${original.label}: ${title}`} kind="accent" size={size} iconSize={20}
            href={original.href} target={original.target} />}
          {onTomorrow && <IconButton icon="event_upcoming" label={`Move ${title} to tomorrow`} size={size} onClick={onTomorrow} />}
          {onClose && <IconButton icon="close" label={closeLabel ?? `Close ${title}`} size={size} onClick={onClose} />}
          {onTimer && <IconButton icon={timing ? "pause" : "play_arrow"} label={timing ? "Pause the timer" : "Start a pomodoro on this"}
            kind={timing ? "on" : "plain"} size={size} shy onClick={onTimer} />}
        </span>
      )}
      {movable && !done && look !== "month" && (
        <span className={styles.handle} data-handle title="Drag to reorder (or Alt + ↑ ↓)" aria-hidden="true">
          <Icon name="drag_indicator" size={look === "wall" ? 32 : 24} />
        </span>
      )}
    </li>
  );
}
