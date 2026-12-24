import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { AnyDay } from "./AnyDay";

export default {
  Normal: <AnyDay monday="" tasks={tasks.slice(0, 2)} />,
  Empty: <AnyDay monday="" tasks={[]} />,
  Wide: <AnyDay monday="" tasks={tasks.slice(0, 2)} wide />,
} satisfies Examples;
