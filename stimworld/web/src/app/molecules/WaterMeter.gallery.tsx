import type { Examples } from "../../gallery/examples";
import { WaterMeter } from "./WaterMeter";

export default {
  "Part way": <WaterMeter today={3} goal={8} step={1} unit="glasses" />,
  "Past the goal": <WaterMeter today={2500} goal={2000} step={250} unit="ml" />,
} satisfies Examples;
