/* timer (state)
   For: the pomodoro and plain timer: starting it, what it's for, and how long is left.
   Remember: the server keeps the time. This only works out what to show between its answers. */
import { act } from "./api";
import { now } from "./dates";
import { S } from "./store";
import type { Item } from "./types";

export function startTimer(mode: "pomodoro" | "timer", itemId: number | null = null): Promise<unknown> {
  const said = mode === "pomodoro" ? "Pomodoro started" : "Timer started";
  return act("POST", "api/timer/start", { mode, item_id: itemId }, (data) => data?.note ?? said);  // the note says when Focus was full
}
export function onBreak(): boolean {
  return S.timer.status === "running" && (S.timer.phase === "short_break" || S.timer.phase === "long_break");
}
/** The task being timed. */
export function timerItem(): Item | undefined { return S.items.find((i) => i.id === S.timer.item_id); }
export function isTiming(item: Pick<Item, "id">): boolean { return S.timer.status !== "idle" && S.timer.item_id === item.id; }

/** Seconds left of a pomodoro, or seconds so far on a plain timer. */
export function timerSeconds(): number {
  const t = S.timer;
  if (t.status === "running" && t.ends_at) return (+new Date(t.ends_at) - +now()) / 1000;
  if (t.status === "paused" && t.remaining !== undefined) return t.remaining;
  if (t.mode !== "timer") return 0;
  return (t.elapsed || 0) + (t.status === "running" ? (+now() - +new Date(S.now)) / 1000 : 0);
}
/** "Focus", "Focus, paused", "Break's over" or "Round done", or what a meeting has done to it. */
export function timerHeading(): string {
  const t = S.timer;
  if (t.meeting?.status === "over") return "Meeting's over";
  if (t.meeting?.status === "on") return t.meeting.held ? "Waiting for a meeting" : "Paused for a meeting";
  if (t.status === "waiting") return t.next === "focus" ? "Break's over" : "Round done";
  return t.status === "paused" ? `${t.phase_name}, paused` : t.phase_name;
}
