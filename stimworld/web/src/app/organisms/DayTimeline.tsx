/* DayTimeline (organism)
   For: a day drawn to scale in the planner: meetings on the left, tasks with a time on the right, and the free gaps.
   Remember: `at` turns a place on the screen into a time. Times are minutes since midnight.
   With `zone` it also takes tasks dragged from the page's lists (state/drag, zone time:<day>); with `onStretch` a block's bottom edge changes its length. */
import type { PointerEvent, ReactNode, Ref } from "react";
import { useImperativeHandle, useRef, useState } from "react";
import { IconButton } from "../atoms/IconButton";
import { minutes } from "../state/dates";
import { estimateOf, timeLabel } from "../state/estimates";
import { type DayPlan, SNAP } from "../state/plan";
import { useIsPhone } from "../state/screen";
import { openTask } from "../state/sheet";
import { lanesFor, stretchTo } from "../state/timegrid";
import type { Item } from "../state/types";
import styles from "./DayTimeline.module.css";

const TOO_SHORT_PX = 34;  // for two lines, so the name and time share one

export type TimelineHandle = {
  /** The time under a point, or null when it isn't over the day. */
  at: (x: number, y: number) => number | null;
  /** The day's left edge. A task dragged past it loses its time. */
  left: () => number;
};
export type DayTimelineProps = {
  plan: DayPlan;
  /** A task being dragged in, and the time it would get. */
  preview?: { item: Item; minute: number } | null;
  picked?: number | null;
  /** The time tapped, or the start of the gap that was. */
  onTime: (minute: number) => void;
  /** Move a task to another time, or take its time off with null. */
  onPlace: (item: Item, minute: number | null) => void;
  /** Something to show at a time, over the hours, such as the + box after a tap. */
  extra?: { minute: number; node: ReactNode };
  onGrab?: (e: PointerEvent, item: Item) => void;
  /** Take tasks dragged from lists elsewhere on the page (state/drag), at the height they're let go. */
  zone?: boolean;
  /** A block's bottom edge can be dragged, to change how long the task takes, in minutes. */
  onStretch?: (item: Item, minutes: number) => void;
  /** Narrow: short hour labels, no lane names, meetings in a thin strip. */
  compact?: boolean;
  /** The hours to draw, in minutes, when days side by side must line up. */
  range?: [from: number, to: number];
  ref?: Ref<TimelineHandle>;
};

export function DayTimeline({ plan: p, preview, picked, onTime, onPlace, onGrab, zone, onStretch, compact = false, range, extra, ref }: DayTimelineProps) {
  const box = useRef<HTMLDivElement>(null);
  const [stretching, setStretching] = useState<{ id: number; minutes: number } | null>(null);
  const scale = useIsPhone() ? 1.1 : 1.3;  // pixels a minute
  const first = Math.floor((range?.[0] ?? p.from) / 60) * 60, last = Math.ceil((range?.[1] ?? p.to) / 60) * 60;
  // which spans sit beside which: meetings on the left, your tasks and worked time on the right, each whole-width when alone
  const theirs = p.meetings.map((e) => [e.start, e.end] as const);
  const mine = [...p.tasks.map((t) => [t.start, t.start + t.est.m] as const), ...p.worked.map((w) => [w.start, w.end] as const)];
  const beside = (a: number, z: number, others: (readonly [number, number])[]) => others.some(([b, y]) => b < z && y > a);
  const lanes = lanesFor(p.moments.map((m) => m.minute), Math.ceil(16 / scale));  // marks closer than about their own size step aside
  const place = (start: number, length: number, least = 0) => ({ top: `${(start - first) * scale}px`, height: `${Math.max(length * scale, least)}px` });
  const minuteAt = (y: number) => first + Math.round((y - box.current!.getBoundingClientRect().top) / scale / SNAP) * SNAP;
  useImperativeHandle(ref, () => ({
    at: (x, y) => {
      const r = box.current!.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? minuteAt(y) : null;
    },
    left: () => box.current!.getBoundingClientRect().left,
  }));
  const hours = Array.from({ length: (last - first) / 60 + 1 }, (_, n) => first + n * 60);
  const line = (length: number) => (length * scale < TOO_SHORT_PX ? styles.short : "");
  /** Drag a block's bottom edge: its length follows the pointer, and is saved when let go. */
  const stretch = (e: PointerEvent, item: Item, start: number) => {
    if (!onStretch || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const length = (y: number) => stretchTo(start, first + (y - box.current!.getBoundingClientRect().top) / scale);
    const move = (ev: globalThis.PointerEvent) => setStretching({ id: item.id, minutes: length(ev.clientY) });
    const up = (ev: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setStretching(null);
      const m = length(ev.clientY);
      if (m !== estimateOf(item).m) onStretch(item, m);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div ref={box} className={`${styles.day} ${compact ? styles.compact : ""}`} aria-label="Your day" style={{ height: `${(last - first) * scale}px` }}
      {...(zone ? { "data-zone": `time:${p.day}`, "data-time": "", "data-from": first, "data-to": last } : {})}
      onClick={(e) => { if (!(e.target as Element).closest("button, [data-block]")) onTime(minuteAt(e.clientY)); }}>
      {hours.map((m) => <div key={m} className={styles.hour} style={{ top: place(m, 0).top }}><span>{compact ? timeLabel(m).replace(/:00| /g, "") : timeLabel(m)}</span></div>)}
      <div className={styles.hours} data-hours style={place(p.from, p.to - p.from)} />
      {p.gaps.map(([from, to]) => (
        <button key={from} type="button" className={styles.gap} style={place(from, to - from)} aria-label={`${minutes(to - from)} free from ${timeLabel(from)}`} onClick={(e) => onTime(Math.max(from, minuteAt(e.clientY)))}>
          <span>{minutes(to - from)} free</span>
        </button>
      ))}
      {p.meetings.map((e, n) => (  // a meeting takes the whole width unless a task sits beside it
        <div key={n} data-block className={`${styles.block} ${styles.meeting} ${styles[e.context] ?? ""} ${line(e.end - e.start)} ${beside(e.start, e.end, mine) ? "" : styles.alone}`} style={place(e.start, e.end - e.start, 18)}
          title={`${e.title}, ${timeLabel(e.start)} to ${timeLabel(e.end)}`}>
          <b>{e.title}</b><small>{line(e.end - e.start) ? timeLabel(e.start) : `${timeLabel(e.start)} to ${timeLabel(e.end)}`}</small>
        </div>
      ))}
      {p.tasks.map(({ item, est: planned, start, end: plannedEnd }) => {
        const est = stretching?.id === item.id ? { ...planned, m: stretching.minutes, guess: false } : planned, end = start + est.m || plannedEnd;
        const done = item.status === "done", clash = !done && p.meetings.some((e) => e.start < end && e.end > start);
        const alone = beside(start, end, theirs) ? "" : styles.alone;  // and a task does unless a meeting sits beside it
        if (done) return (  // finished: stays where it was, ticked, and can be opened but not moved
          <div key={item.id} data-block data-id={item.id} data-done tabIndex={0} style={place(start, est.m, 22)} className={`${styles.block} ${styles.task} ${styles.done} ${line(est.m)} ${alone}`}
            title={`${item.title}, done`}>
            <b>{item.title}</b>
            <small>{timeLabel(start)}, done</small>
          </div>
        );
        return (
          <div key={item.id} data-block data-id={item.id} tabIndex={0} style={place(start, est.m, 22)}
            className={`${styles.block} ${styles.task} ${clash ? styles.clash : ""} ${line(est.m)} ${picked === item.id ? styles.picked : ""} ${alone}`}
            title={clash ? "Overlaps a meeting" : `${item.title}, ${minutes(est.m)}`} onPointerDown={onGrab && ((e) => onGrab(e, item))}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); onPlace(item, Math.max(0, start + (e.key === "ArrowUp" ? -SNAP : SNAP))); }
              if (e.key === "Delete" || e.key === "Backspace") onPlace(item, null);
            }}>
            <b>{item.title}</b>
            <small>{timeLabel(start)}, {minutes(est.m)}{est.guess ? " (a guess)" : ""}{clash ? ". Overlaps a meeting" : ""}</small>
            <span className={styles.off}><IconButton icon="close" size={32} label={`Take the time off ${item.title}`} onClick={() => onPlace(item, null)} /></span>
            {onStretch && <span className={styles.stretch} role="separator" aria-label={`Make ${item.title} longer or shorter`} onPointerDown={(e) => stretch(e, item, start)} />}
          </div>
        );
      })}
      {p.worked.map(({ item, start, end, running, worked }) => (  // worked time: fixed where it happened, opens the task
        <div key={`worked-${item.id}-${start}`} data-block data-worked data-id={item.id} tabIndex={0} role="button" style={place(start, end - start, 22)}
          className={`${styles.block} ${styles.task} ${styles.done} ${styles.worked} ${line(end - start)} ${beside(start, end, theirs) ? "" : styles.alone}`} title={`${item.title}, worked ${minutes(worked)}`}
          onClick={() => openTask(item.id)} onKeyDown={(e) => { if (e.key === "Enter") openTask(item.id); }}>
          <b>{item.title}</b>
          <small>{timeLabel(start)}, {running ? `working now, ${minutes(worked)} so far` : `worked ${minutes(worked)}`}</small>
        </div>
      ))}
      {p.moments.map((m, n) => (  // a dose or a reminder: a mark at its time, with a thin line to when a reminder was done; close ones step aside
        <button key={`${m.kind}-${m.id}-${m.minute}`} type="button" data-moment={m.kind} data-lane={lanes[n]} className={`${styles.moment} ${styles[m.kind] ?? ""}`}
          style={{ top: place(m.minute, 0).top, right: `calc(var(--sp-4) + ${lanes[n]} * var(--sp-16))`,
            height: `calc(${Math.max(0, ((m.until ?? m.minute) - m.minute) * scale)}px + var(--sp-12))` }} title={`${m.title}, ${m.note}`}
          aria-label={`${m.title}, ${m.note}`} onClick={() => (m.kind === "dose" ? (location.hash = `#/health/medicine/${m.id}`) : openTask(m.id))} />
      ))}
      {extra && <div className={styles.extra} style={{ top: place(extra.minute, 0).top }} onClick={(e) => e.stopPropagation()}>{extra.node}</div>}
      {preview && (
        <div data-preview className={`${styles.block} ${styles.preview}`} style={place(preview.minute, estimateOf(preview.item).m)}>
          {timeLabel(preview.minute)}, {minutes(estimateOf(preview.item).m)}
        </div>
      )}
      {p.isToday && p.nowM >= first && p.nowM <= last && <div className={styles.now} style={{ top: place(p.nowM, 0).top }}><span>{timeLabel(p.nowM)}</span></div>}
    </div>
  );
}
