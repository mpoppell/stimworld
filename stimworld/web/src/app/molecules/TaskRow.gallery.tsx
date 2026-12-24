import type { Examples } from "../../gallery/examples";
import type { Fact } from "../state/facts";
import { TaskRow } from "./TaskRow";

const row = { id: 1, title: "Paint the fence", movable: true };
const nothing = () => {};
const facts: Fact[] = [
  { kind: "score", text: "12", title: "Score" }, { kind: "from", icon: "star_fill", text: "From Sam" }, { kind: "urgent", text: "Critical" },
  { kind: "high", text: "High" }, { kind: "accent", text: "Carried over ×2" }, { text: "Due Friday" },
  { kind: "place", icon: "location_on", text: "Home › Study", title: "Home › Study" }, { kind: "stream", dot: "var(--sw-home)", text: "House" },
  { kind: "strong", text: "Doing" }, { kind: "quiet", text: "Untouched 3 weeks" }, { kind: "connection", icon: "link", text: "Linked to Colours" },
];

export default {
  Plain: <TaskRow {...row} onTimer={nothing} />,
  "Every fact": <TaskRow {...row} facts={facts} marker="focus" onTimer={nothing} />,
  Done: <TaskRow {...row} done marker="" facts={[{ text: "10 min" }]} />,
  "Open beside the list": <TaskRow {...row} selected marker="waiting" facts={[{ text: "Waiting" }]} onTimer={nothing} />,
  "Being timed": <TaskRow {...row} timing marker="in_progress" onTimer={nothing} />,
  "With its buttons": <TaskRow {...row} onAddToday={nothing} onClose={nothing} original={{ href: "/todo", label: "Open the list in Home Assistant", target: "_top" }} />,
  "In a stream's column": <TaskRow {...row} look="column" marker="ongoing" facts={[{ text: "Ongoing" }]} onTimer={nothing} />,
  "Done in a column": <TaskRow {...row} look="column" done />,
  "On the wall": <TaskRow {...row} look="wall" marker="today" facts={[{ text: "Due Friday" }]} />,
  "In a day": <TaskRow {...row} look="day" facts={[{ kind: "high", text: "High" }]} original={{ href: "/todo", label: "Open", target: "_top" }} />,
  "Any day this week": <TaskRow {...row} look="wideDay" onTimer={nothing} />,
  Unplanned: <TaskRow {...row} look="bare" onAddToday={nothing} />,
} satisfies Examples;
