import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { addDays } from "../state/dates";
import { Schedule } from "./Schedule";

export default { Today: <Schedule />, "A day with nothing on": <Schedule day={addDays(sample.today, 1)} /> } satisfies Examples;
