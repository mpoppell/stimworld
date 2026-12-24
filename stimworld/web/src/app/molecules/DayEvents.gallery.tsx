import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { DayEvents } from "./DayEvents";

const [binDay, ...meetings] = sample.agenda!.events;
const more = () => {};

export default {
  Normal: <DayEvents allDay={[binDay]} meetings={meetings} workday={480} onMore={more} />,
  "A full day": <DayEvents allDay={[]} meetings={[...meetings, ...meetings, ...meetings].map((e, n) => ({ ...e, id: String(n) }))} workday={240} onMore={more} />,
} satisfies Examples;
