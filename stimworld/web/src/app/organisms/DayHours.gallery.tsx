import type { Examples } from "../../gallery/examples";
import { todayIso } from "../state/dates";
import { DayHours } from "./DayHours";

export default {
  "Today": <DayHours day={todayIso()} />,
  "In a column of the Week": <div style={{ width: 200 }}><DayHours day={todayIso()} compact /></div>,
} satisfies Examples;
