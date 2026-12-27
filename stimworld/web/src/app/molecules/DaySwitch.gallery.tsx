import type { Examples } from "../../gallery/examples";
import { DaySwitch } from "./DaySwitch";

export default { Day: <DaySwitch value="day" onPick={() => undefined} />, Week: <DaySwitch value="week" onPick={() => undefined} />, Month: <DaySwitch value="month" onPick={() => undefined} /> } satisfies Examples;
