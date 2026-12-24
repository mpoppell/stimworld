import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { SleepCard } from "./SleepCard";

const last = health.sleep.nights[0];
export default {
  Full: <SleepCard night={last} goal={480} onChange={() => undefined} />,
  "Compact, on Today": <SleepCard night={last} goal={480} look="compact" onOpen={() => undefined} />,
  "No nights yet": <SleepCard night={null} goal={480} />,
} satisfies Examples;
