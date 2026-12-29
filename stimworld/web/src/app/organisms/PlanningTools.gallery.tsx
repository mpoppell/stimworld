import type { Examples } from "../../gallery/examples";
import { PlanningTools } from "./PlanningTools";

const nothing = () => {};

export default {
  Normal: <PlanningTools toFill={3} onFill={nothing} onClear={nothing} />,
  "A task picked, nothing to fill": <PlanningTools toFill={0} picking onFill={nothing} onClear={nothing} />,
} satisfies Examples;
