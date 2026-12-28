import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { REPLAY, type ReplayWeek } from "../world/replay";
import { ReplayBar } from "./ReplayBar";

export const SAMPLE_WEEK: ReplayWeek = {
  week: "2026-12-07", this_week: false, now: null,
  days: ["07", "08", "09", "10", "11", "12", "13"].map((d, n) => ({ date: `2026-12-${d}`, supplies: [14, 22, 9, 30, 18, 4, 0][n], logged_minutes: [300, 340, 120, 400, 260, 0, 0][n], capacity_minutes: n < 5 ? 456 : 0 })),
  events: [{ kind: "done", day: 0, hour: 10, ctx: "work", stream: "Projects", title: "Write the spec", points: 5 }],
  summary: { done: 23, by_stream: { Projects: 9, Development: 7, Chores: 5, Shopping: 2 }, logged_minutes: 1420, capacity_minutes: 2280,
    carried: [{ id: 1, title: "Quote the deck", ctx: "home", stream: "Chores" }, { id: 2, title: "Book the sparky", ctx: "home", stream: "Chores" }],
    next_week: ["14", "15", "16", "17", "18", "19", "20"].map((d, n) => ({ date: `2026-12-${d}`, planned_minutes: [300, 520, 200, 380, 120, 60, 0][n], capacity_minutes: n < 5 ? 456 : 0 })) },
};
Object.assign(REPLAY, { on: true, data: SAMPLE_WEEK, at: 63.5, playing: true, speed: 2, ended: false, handled: { 2: "Planned for next week" } }); // set here, so it stays
const none = () => {};
export default {
  "Playing": <Screen tall={200}><ReplayBar onPlay={none} onSeek={none} onSpeed={none} onWeek={none} onClose={none} /></Screen>,
} satisfies Examples;
