import { startTimer, timerItem, timerSeconds as timerRemaining } from "../../app/state/timer";
import { act } from "../../app/state/api";
import { clock, now, todayIso } from "../../app/state/dates";
import { inContext } from "../../app/state/filters";
import { label } from "../../app/state/names";
import { S } from "../../app/state/store";
import { button, el, icon } from "../atoms/dom.js";
import { row } from "../molecules/task-row.js";


function viewDisplay() {
  const items = S.items.filter((i) => inContext(i));
  const today = items.filter((i) => i.today);
  const done = items.filter((i) => i.status === "done" && i.completed_at >= `${todayIso()}T00:00`);
  const t = S.timer;
  const side = el("div", { class: "side" });
  if (t.status === "idle") {
    side.append(el("div", { class: "phase" }, "No timer running"),
      button("filled", "Start pomodoro", () => startTimer("pomodoro"), { icon: "play_arrow" }));
  } else {
    const item = timerItem();
    side.append(
      t.status === "waiting" ? el("div", { class: "clock" }, "–") : el("div", { class: "clock", id: "clock" }, clock(timerRemaining())),
      el("div", { class: "phase" }, t.status === "waiting" ? (t.next === "focus" ? "Break's over" : "Round done") : t.phase_name,
        item ? `: ${item.title}` : ""),
      t.status === "waiting"
        ? button("filled", t.next === "focus" ? "Start focus" : "Start break", () => act("POST", "api/timer/next"))
        : button("tonal", t.status === "running" ? "Pause" : "Resume", () => act("POST", `api/timer/${t.status === "running" ? "pause" : "resume"}`),
          { icon: t.status === "running" ? "pause" : "play_arrow" }));
  }
  return el("div", { class: "wall" },
    el("div", {},
      el("div", { class: "now", id: "wall-clock" }, now().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })),
      el("div", { class: "ctx" }, `${label(S.context.context)}, ${today.length} to do today`),
      today.length || done.length
        ? el("div", { "data-zone": "wall" }, el("ul", { class: "list" }, today.map((i) => row(i, { noTimer: true })), done.map((i) => row(i, { noTimer: true }))))
        : el("p", { class: "empty" }, "All clear for today.")),
    side,
    el("a", { class: "btn tonal state exit", href: "#/today" }, icon("close"), "Leave wall view"));
}

export { viewDisplay };
