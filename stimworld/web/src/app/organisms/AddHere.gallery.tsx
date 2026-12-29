import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { AddHere } from "./AddHere";

export default {
  "A +, as on a day": <AddHere zone={`day:${sample.today}`} label="Add on Today" />,
  "Open, as after a tap": <AddHere zone="focus" label="Add to Focus" startOpen />,
  "Open with a time, as at the end of the Schedule's list": <AddHere zone={`time:${sample.today}`} label="Add at a time" minute={14 * 60} askTime startOpen />,
} satisfies Examples;
