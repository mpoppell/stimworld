import type { Examples } from "../../gallery/examples";
import { PlaceLine } from "./PlaceLine";

const open = () => {};
export default {
  Place: <PlaceLine title="Clinic" about="1 dose due now" placeKey="clinic" onOpen={open} end="arrow" />,
  "In focus": <PlaceLine title="Write the test plan" about="Projects, planned" placeKey="task:1" onOpen={open} end="star" />,
  Done: <PlaceLine title="Book the gutter clean" about="Chores, done" placeKey="task:4" onOpen={open} done />,
} satisfies Examples;
