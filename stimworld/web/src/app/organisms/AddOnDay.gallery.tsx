import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { AddOnDay } from "./AddOnDay";

export default {
  Normal: <AddOnDay day={sample.today} />,
  "Small, as in Month": <AddOnDay day={sample.today} small />,
  "Open, as after a double-click": <AddOnDay day={sample.today} small startOpen />,
} satisfies Examples;
