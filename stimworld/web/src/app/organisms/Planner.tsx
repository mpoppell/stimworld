/* Planner (organism)
   For: planning a day: tasks dragged, or tapped and then given a time, into the free gaps between meetings.
   Remember: the sums are in state/plan and state/planner. This only draws them and follows the pointer. */
import { type PointerEvent as Press, useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Label } from "../atoms/Label";
import { Dialog } from "../molecules/Dialog";
import { PlanCard } from "../molecules/PlanCard";
import { act } from "../state/api";
import { dayName, dueText, minutes, todayIso } from "../state/dates";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { estimateOf } from "../state/estimates";
import { dayPlan, planSummary } from "../state/plan";
import { fillGaps, placeTask, savePlan, toFitIn } from "../state/planner";
import { useStore } from "../state/store";
import type { Item } from "../state/types";
import { DayTimeline, type TimelineHandle } from "./DayTimeline";
import styles from "./Planner.module.css";

const DRAG_PX = 6, REST_SHOWN = 40;

/** A task in hand: where the pointer is, and the time it would get there. */
type Held = { item: Item; x: number; y: number; minute: number | null };

export function Planner({ day, pick }: DialogProps["planner"]) {
  const { S } = useStore();
  const [picked, setPicked] = useState<number | null>(pick ?? null);
  const [showRest, setShowRest] = useState(false);
  const [held, setHeld] = useState<Held | null>(null);
  const timeline = useRef<TimelineHandle>(null);
  const plan = dayPlan(day), { meant, rest } = toFitIn(day), slots = fillGaps(plan.gaps, meant);

  const toggle = (item: Item) => setPicked((now) => (now === item.id ? null : item.id));
  const place = (item: Item, minute: number | null) => { placeTask(day, item, minute).catch(() => {}); };
  const giveTime = (minute: number) => {
    const item = S.items.find((i) => i.id === picked);
    if (!item) return;
    setPicked(null);
    place(item, minute);
  };
  /** Follow the pointer until it's let go. A press that hardly moves is a tap, which picks a task from the list. */
  const grab = (from: "list" | "day") => (e: Press, item: Item) => {
    if (e.button !== 0 || (e.target as Element).closest("button, select, a")) return;
    const { clientX, clientY } = e;
    let dragging = false;
    const move = (ev: PointerEvent) => {
      dragging ||= Math.hypot(ev.clientX - clientX, ev.clientY - clientY) >= DRAG_PX;
      if (!dragging) return;
      ev.preventDefault();
      setHeld({ item, x: ev.clientX, y: ev.clientY, minute: timeline.current?.at(ev.clientX, ev.clientY) ?? null });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setHeld(null);
      if (!dragging) { if (from === "list" && ev.type === "pointerup") toggle(item); return; }
      const minute = timeline.current?.at(ev.clientX, ev.clientY) ?? null;
      if (minute !== null) place(item, minute);
      else if (from === "day" && timeline.current && ev.clientX < timeline.current.left()) place(item, null);  // back onto the list
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const card = (item: Item) => {
    const note = [item.importance === "critical" ? "Critical" : item.importance === "high" ? "High" : null, item.due && `Due ${dueText(item.due)}`,
      item.planned_day && item.planned_day < day && "Carried over"].filter(Boolean).join(", ");
    return (
      <PlanCard key={item.id} id={item.id} title={item.title} note={note} estimate={estimateOf(item)} picked={picked === item.id} onPick={() => toggle(item)}
        onPointerDown={(e) => grab("list")(e, item)} onEstimate={(m) => act("PATCH", `api/items/${item.id}`, { estimate: m }, `${item.title}: about ${minutes(m)}`)} />
    );
  };
  const summary = (
    <div className={styles.summary} aria-live="polite">
      <strong>{planSummary(plan)}</strong>
      <span className={styles.actions}>
        {slots.length > 0 && (
          <Button kind="tonal" icon="bolt" onClick={() => savePlan(day, slots, `Planned ${slots.length} task${slots.length > 1 ? "s" : ""}`)}>Fill the gaps ({slots.length})</Button>
        )}
        {plan.tasks.length > 0 && (
          <Button kind="text" onClick={() => savePlan(day, plan.tasks.map((t) => ({ item: t.item.id, time: null })), "Plan cleared")}>Clear the plan</Button>
        )}
      </span>
    </div>
  );
  return (
    <Dialog title={day === todayIso() ? "Plan today" : `Plan ${dayName(day)}`} size="wide" phone="full" top={summary} onClose={closeDialog}>
      <div className={styles.halves}>
        <div className={styles.list}>
          <Label>To fit in</Label>
          {meant.length > 0 ? <ul>{meant.map(card)}</ul> : <Hint>Nothing planned for the day without a time.</Hint>}
          {rest.length > 0 && (
            <Button kind="text" icon={showRest ? "expand_less" : "expand_more"} onClick={() => setShowRest(!showRest)}>{showRest ? "Fewer tasks" : `Other tasks (${rest.length})`}</Button>
          )}
          {showRest && <ul>{rest.slice(0, REST_SHOWN).map(card)}</ul>}
          <Help small>{picked ? "Now tap a time on the day." : "Drag a task onto your day, or tap it and then tap a time."}</Help>
        </div>
        <div className={styles.day}>
          <DayTimeline ref={timeline} plan={plan} picked={picked} onTime={giveTime} onPlace={place} onGrab={grab("day")}
            preview={held && held.minute !== null ? { item: held.item, minute: held.minute } : null} />
        </div>
      </div>
      {held && <div className={styles.held} style={{ left: `${held.x + 12}px`, top: `${held.y + 8}px` }}>{held.item.title}</div>}
    </Dialog>
  );
}
