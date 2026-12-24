import type { Examples } from "../../gallery/examples";
import type { Task } from "../world/types";
import { TaskLine } from "./TaskLine";

const task: Task = { id: 1, title: "Clean the green bin", ctx: "home", stream: "Chores", stage: "planned" };
const act = { onOpen: () => {}, onTick: () => {} };
export default {
  Planned: <TaskLine task={task} {...act} />,
  "In focus, on a shift": <TaskLine task={{ ...task, focus: true, stage: "started" }} onShift {...act} />,
  "Overdue and waiting": <TaskLine task={{ ...task, overdue: true, waiting: "a new bin" }} {...act} />,
  Done: <TaskLine task={{ ...task, stage: "built" }} quiet {...act} />,
} satisfies Examples;
