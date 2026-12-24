import type { Examples } from "../../gallery/examples";
import { DATA } from "../world/day";
import { TaskCard } from "./TaskCard";

export default {
  "Under way": <div><TaskCard task={DATA.tasks[0]} /></div>,
  Done: <div><TaskCard task={DATA.tasks[1]} /></div>,
} satisfies Examples;
