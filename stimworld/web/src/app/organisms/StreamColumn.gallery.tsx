import type { Examples } from "../../gallery/examples";
import { streams, tasks } from "../../gallery/sample";
import { StreamColumn } from "./StreamColumn";

export default {
  "In step with a list": <StreamColumn stream={streams[0]} tasks={tasks} />,
  "Nothing open": <StreamColumn stream={streams[1]} tasks={[]} />,
} satisfies Examples;
