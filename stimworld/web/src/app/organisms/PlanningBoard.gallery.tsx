import type { Examples } from "../../gallery/examples";
import { Hint } from "../atoms/Hint";
import { PlanningBoard } from "./PlanningBoard";

const nothing = () => {};
const side = (text: string) => <Hint>{text}</Hint>;

export default {
  Normal: (
    <PlanningBoard title="Plan today" toFill={3} schedule={side("The day's hours go here.")} onFill={nothing} onClear={nothing} onDone={nothing}>
      {side("Focus, Today and the other lists go here.")}
    </PlanningBoard>
  ),
  "A task picked, nothing left to fill": (
    <PlanningBoard title="Plan Tomorrow" toFill={0} picking schedule={side("The day's hours go here.")} onFill={nothing} onClear={nothing} onDone={nothing}>
      {side("That day's tasks go here.")}
    </PlanningBoard>
  ),
} satisfies Examples;
