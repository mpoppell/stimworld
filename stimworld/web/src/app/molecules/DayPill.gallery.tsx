import type { Examples } from "../../gallery/examples";
import { DayPill } from "./DayPill";

const day = { letter: "T", number: 24, name: "Thursday 24 December", count: 3, zone: "", selected: false, onPick: () => {} };

export default {
  Normal: <DayPill {...day} when="future" />,
  Today: <DayPill {...day} when="today" />,
  "Gone by, with nothing on it": <DayPill {...day} when="past" count={0} />,
  Selected: <DayPill {...day} when="today" selected />,
} satisfies Examples;
