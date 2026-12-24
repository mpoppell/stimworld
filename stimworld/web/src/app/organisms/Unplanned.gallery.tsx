import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { Unplanned } from "./Unplanned";

export default {
  Normal: <Unplanned tasks={tasks.slice(0, 2)} />,
  Empty: <Unplanned tasks={[]} />,
} satisfies Examples;
