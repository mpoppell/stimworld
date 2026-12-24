import type { Examples } from "../../gallery/examples";
import { sample, tasks } from "../../gallery/sample";
import { addDays } from "../state/dates";
import { DayColumn } from "./DayColumn";

export default {
  Today: <DayColumn day={sample.today} tasks={tasks.slice(0, 2)} />,
  "With nothing on it": <DayColumn day={addDays(sample.today, 1)} tasks={[]} />,
} satisfies Examples;
