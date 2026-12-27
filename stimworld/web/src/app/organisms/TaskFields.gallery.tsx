import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { setState } from "../state/store";
import type { Item, State } from "../state/types";
import { TaskFields } from "./TaskFields";

setState({ ...sample, task_fields: [{ key: "x_cost", label: "Cost", type: "number" }, { key: "x_supplier", label: "Supplier", type: "text" },
  { key: "x_stage", label: "Stage", type: "select", choices: ["Asked", "Quoted", "Booked"] }, { key: "x_quote_by", label: "Quote by", type: "date" },
  { key: "x_notes", label: "Supplier notes", type: "longtext" }] } as State);
const task = (fields: Item["fields"]) => ({ ...sample.items[0], fields }) as Item;

export default {
  "Some filled in": <TaskFields item={task({ x_cost: 1250, x_supplier: "Bunnings", x_stage: "Quoted" })} manage />,
  "None filled in, for an Assigned account": <TaskFields item={task({})} />,
} satisfies Examples;
