import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { SleepWeek } from "./SleepWeek";

export default { Normal: <SleepWeek sleep={health.sleep} chosen={health.sleep.nights[0].night} onPick={() => undefined} /> } satisfies Examples;
