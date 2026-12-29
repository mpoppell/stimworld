import type { Examples } from "../../gallery/examples";
import { Hint } from "../atoms/Hint";
import { PlanningBoard } from "./PlanningBoard";

const side = (text: string) => <Hint>{text}</Hint>;

export default {
  Normal: <PlanningBoard schedule={side("The day's hours go here.")}>{side("Focus, Today and the other lists go here.")}</PlanningBoard>,
} satisfies Examples;
