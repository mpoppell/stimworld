import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import type { Item } from "../state/types";
import { RepeatField } from "./RepeatField";

const task = (repeat: Item["repeat"]) => ({ ...sample.items[0], source: "local", repeat }) as Item;

export default {
  Never: <RepeatField item={task(null)} />,
  Weekly: <RepeatField item={task({ every: 1, unit: "week", on: [1] })} />,
  "Custom: every 2 weeks on Tue and Thu": <RepeatField item={task({ every: 2, unit: "week", on: [1, 3] })} />,
  "Custom: 10 days after it's done": <RepeatField item={task({ every: 10, unit: "day", after_done: true })} />,
} satisfies Examples;
