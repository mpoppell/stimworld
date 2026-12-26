import type { Examples } from "../../gallery/examples";
import { DaySwitch } from "./DaySwitch";

export default { Day: <DaySwitch value="day" onPick={() => undefined} />, Week: <DaySwitch value="week" onPick={() => undefined} /> } satisfies Examples;
