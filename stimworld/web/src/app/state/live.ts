/* live (state)
   For: keeping the screen up to date while it's open, whichever device or app made the change.
   Remember: when the live connection drops, it asks every 15 seconds until it's back. */
import { api } from "./api";
import { S, setState } from "./store";
import { timerSeconds } from "./timer";

let refreshing: Promise<void> | null = null;

export function refresh(): Promise<void> {
  refreshing ??= api("GET", "api/state").then(setState).catch(() => {}).finally(() => { refreshing = null; });
  return refreshing;
}

export function listen(): void {
  let poll: ReturnType<typeof setInterval> | undefined;
  const ask = () => { poll ??= setInterval(refresh, 15000); };
  try {
    const stream = new EventSource("api/stream");
    let timer: ReturnType<typeof setTimeout> | undefined;
    stream.addEventListener("change", () => { clearTimeout(timer); timer = setTimeout(refresh, 120); });
    stream.addEventListener("hello", () => { clearInterval(poll); poll = undefined; });
    stream.onerror = ask;
  } catch {
    ask();
  }
  setInterval(() => { if (S?.timer.ends_at && S.timer.status !== "waiting" && timerSeconds() <= 0) refresh(); }, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
}
