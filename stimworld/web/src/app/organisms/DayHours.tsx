/* DayHours (organism)
   For: a day's hours to scale, on the Calendar's Day and Week: meetings and planned blocks. Tasks dragged onto it from the page's lists get that time;
   blocks are moved by dragging, stretched by their bottom edge, opened with a tap, and taken off with their ×.
   Remember: the drawing is DayTimeline; the drop from other lists is state/drag (zone time:<day>). A tap on free time opens the planner. */
import { type PointerEvent, useRef, useState } from "react";
import { act } from "../state/api";
import { minutes } from "../state/dates";
import { placePicked, startPlanning } from "../state/planning";
import { dayPlan } from "../state/plan";
import { placeTask } from "../state/planner";
import { openTask } from "../state/sheet";
import { useStore } from "../state/store";
import type { Item } from "../state/types";
import styles from "./DayHours.module.css";
import { DayTimeline, type TimelineHandle } from "./DayTimeline";

export type DayHoursProps = { day: string; /** Narrow, for a column of the Week. */ compact?: boolean; /** The same hours for every day of a week. */ range?: [number, number] };

/** The day's hours: meetings and blocks to scale. Tasks are dragged on from the page's lists, blocks moved, stretched, or taken off. */
export function DayHours({ day, compact = false, range }: DayHoursProps) {
  useStore();
  const plan = dayPlan(day), timeline = useRef<TimelineHandle>(null);
  const [held, setHeld] = useState<{ item: Item; minute: number | null } | null>(null);
  const place = (item: Item, minute: number | null) => { placeTask(day, item, minute).catch(() => {}); };
  const grab = (e: PointerEvent, item: Item) => {
    if (e.button !== 0 || (e.target as Element).closest("button, [role=separator]")) return;
    const { clientX, clientY } = e;
    let moving = false;
    const move = (ev: globalThis.PointerEvent) => {
      moving ||= Math.hypot(ev.clientX - clientX, ev.clientY - clientY) >= 6;
      if (moving) { ev.preventDefault(); setHeld({ item, minute: timeline.current?.at(ev.clientX, ev.clientY) ?? null }); }
    };
    const up = (ev: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setHeld(null);
      if (!moving) { openTask(item.id); return; }
      const minute = timeline.current?.at(ev.clientX, ev.clientY) ?? null;
      if (minute !== null) place(item, minute);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
  };
  return (
    <div className={compact ? styles.compact : styles.hours}>
      <DayTimeline ref={timeline} plan={plan} zone compact={compact} range={range} onTime={(minute) => { if (!placePicked(day, minute)) startPlanning(day); }} onPlace={place} onGrab={grab}
        onStretch={(item, m) => act("PATCH", `api/items/${item.id}`, { estimate: m }, `${item.title}: ${minutes(m)}`)}
        preview={held && held.minute !== null ? { item: held.item, minute: held.minute } : null} />
    </div>
  );
}

