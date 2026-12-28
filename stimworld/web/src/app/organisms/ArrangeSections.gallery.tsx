import type { Examples } from "../../gallery/examples";
import { startArranging } from "../state/task-layout";
import { ArrangeSections } from "./ArrangeSections";

startArranging();
export default {
  "An Everything account, with a layout of its own": <ArrangeSections forEveryone ownLayout />,
  "An Assigned account": <ArrangeSections forEveryone={false} ownLayout={false} />,
} satisfies Examples;
