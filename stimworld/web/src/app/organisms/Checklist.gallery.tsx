import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import type { Item } from "../state/types";
import { Checklist } from "./Checklist";

const task = (checklist: Item["checklist"]) => ({ ...sample.items[0], checklist }) as Item;

export default {
  "No steps yet": <Checklist item={task([])} />,
  "Some ticked": <Checklist item={task([{ id: "a", text: "Passport", done: true }, { id: "b", text: "Chargers", done: false }, { id: "c", text: "Book the airport parking", done: false }])} />,
} satisfies Examples;
