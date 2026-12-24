import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { SleepBars } from "./SleepBars";

export default {
  "Two weeks": <SleepBars nights={health.sleep.nights} goal={480} chosen={health.sleep.nights[0].night} onPick={() => undefined} />,
  "One night": <SleepBars nights={health.sleep.nights.slice(0, 1)} goal={480} />,
} satisfies Examples;
