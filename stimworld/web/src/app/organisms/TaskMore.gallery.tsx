import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { TaskMore } from "./TaskMore";

export default { Normal: <TaskMore item={tasks[0]} /> } satisfies Examples;
