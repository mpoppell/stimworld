import type { ReactNode } from "react";
import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { MonthDay } from "./MonthDay";

const tasks = sample.items.filter((i) => i.status === "open").slice(0, 5);
const none = { allDay: [], timed: 0 };
const box = (day: ReactNode) => <div style={{ width: 180 }}>{day}</div>;

export default {
  "A day with tasks": box(<MonthDay day={sample.today} tasks={tasks.slice(0, 2)} load={{ minutes: 90, level: "" }} meetings={{ allDay: ["Leave"], timed: 3 }} onOpen={() => undefined} />),
  "Crowded and past its hours": box(<MonthDay day={sample.today} tasks={tasks} load={{ minutes: 600, level: "over" }} meetings={none} onOpen={() => undefined} />),
  "Greyed, from the next month": box(<MonthDay day="2027-02-01" out tasks={[]} load={{ minutes: 0, level: "" }} meetings={none} onOpen={() => undefined} />),
} satisfies Examples;
