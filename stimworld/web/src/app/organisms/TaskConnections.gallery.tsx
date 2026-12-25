import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { TaskConnections } from "./TaskConnections";

export default {
  Normal: <TaskConnections item={tasks[0]} />,
  "To look at (Assigned)": <TaskConnections item={tasks[0]} readOnly />,
  "Its own task (Assigned)": <TaskConnections item={tasks[0]} readOnly connect />,
} satisfies Examples;
