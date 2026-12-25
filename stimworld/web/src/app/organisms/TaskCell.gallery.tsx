import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { taskColumns } from "../state/task-table";
import { TaskCell } from "./TaskCell";

const row = (still?: boolean) => <table><tbody><tr>{taskColumns().slice(0, 6).map((c) => <TaskCell key={c.key} item={tasks[0]} column={c} still={still} />)}</tr></tbody></table>;

export default { "A row": row(), "A row on a phone": row(true) } satisfies Examples;
