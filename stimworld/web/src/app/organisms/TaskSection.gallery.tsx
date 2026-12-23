import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { TaskSection } from "./TaskSection";

export default {
  Normal: <TaskSection title="Focus" zone="focus" tasks={tasks.slice(0, 1)} />,
  "With more to show": <TaskSection title="Done today" zone="sample" tasks={tasks} limit={2} />,
  "Empty, for dropping": <TaskSection title="Today" zone="today" tasks={[]} empty="Drag a task here to plan it for today." />,
  Empty: <TaskSection title="Completed in the last week" tasks={[]} empty="Nothing completed in the last week yet." />,
} satisfies Examples;
