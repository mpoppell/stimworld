import type { Examples } from "../../gallery/examples";
import { VerdictDot } from "./VerdictDot";

export default {
  Nothing: <VerdictDot />,
  Right: <VerdictDot verdict="ok" />,
  "Needs work": <VerdictDot verdict="fix" />,
  "Not sure": <VerdictDot verdict="unsure" />,
  Actioned: <VerdictDot verdict="actioned" />,
} satisfies Examples;
