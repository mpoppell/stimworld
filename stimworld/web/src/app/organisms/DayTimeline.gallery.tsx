import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import type { DayPlan } from "../state/plan";
import { DayTimeline } from "./DayTimeline";

const plan: DayPlan = {
  day: "", isToday: true, from: 540, to: 780, nowM: 570, open: 570, free: 165, planned: 45,
  meetings: [{ title: "Tea with Sam", start: 600, end: 645, join: null, context: "home" }],
  tasks: [{ item: tasks[0], start: 660, end: 705, est: { m: 45, from: "set here" } }],
  worked: [], timing: null, moments: [], gaps: [[570, 600], [705, 780]],
};
const nothing = () => {};

export default {
  Normal: <DayTimeline plan={plan} onTime={nothing} onPlace={nothing} />,
  "A task over a meeting, and another on its way": (
    <DayTimeline plan={{ ...plan, tasks: [{ ...plan.tasks[0], start: 630, end: 675 }] }} preview={{ item: tasks[1], minute: 720 }} onTime={nothing} onPlace={nothing} />
  ),
  "Time worked this morning, and a task being worked on now": (
    <DayTimeline plan={{ ...plan, worked: [{ item: tasks[1], start: 540, end: 615, running: false, worked: 65 }, { item: tasks[2], start: 620, end: 630, running: true, worked: 10 }] }}
      onTime={nothing} onPlace={nothing} />
  ),
  "A dose taken, and a reminder done later": (
    <DayTimeline plan={{ ...plan, moments: [
      { kind: "dose", id: 1, minute: 545, until: null, title: "Morning tablet", note: "taken 9:07 AM" },
      { kind: "reminder", id: tasks[0].id, minute: 600, until: 690, title: tasks[0].title, note: "done 11:30 AM" }] }}
      onTime={nothing} onPlace={nothing} />
  ),
} satisfies Examples;
