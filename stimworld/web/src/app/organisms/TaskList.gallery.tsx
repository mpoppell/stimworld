import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { TaskList } from "./TaskList";

export default {
  Normal: <TaskList tasks={tasks} />,
  "In a stream's column": <TaskList tasks={tasks} look="column" hide={{ stream: true }} />,
  Unplanned: <TaskList tasks={tasks.slice(1, 3)} look="bare" addToday noTimer />,
} satisfies Examples;
