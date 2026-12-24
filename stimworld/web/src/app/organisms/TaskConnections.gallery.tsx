import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { TaskConnections } from "./TaskConnections";

export default { Normal: <TaskConnections item={tasks[0]} /> } satisfies Examples;
