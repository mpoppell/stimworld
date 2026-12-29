import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { ScheduleRow } from "./ScheduleRow";

export default {
  Event: <ScheduleRow title="Stand-up" when="9:30 am" length="15 min" note="Room 2" context="work"><Button kind="tonal" size="small" icon="videocam">Join</Button></ScheduleRow>,
  "On now": <ScheduleRow title="Planning" when="10:00 am" length="1 h" note="Now, until 11:00 am" context="work" current />,
  Over: <ScheduleRow title="School run" when="8:15 am" length="30 min" context="home" past />,
  "A task": <ScheduleRow title="Paint the fence" when="1:00 pm" length="45 min" context="home" task />,
  Finished: <ScheduleRow title="Oil the hinges" when="2:00 pm" length="30 min" context="home" task done />,
  "Time worked": <ScheduleRow title="UAT" when="10:05 am" length="worked 35 min" context="work" task worked />,
} satisfies Examples;
