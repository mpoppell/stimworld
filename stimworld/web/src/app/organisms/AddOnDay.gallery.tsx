import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { AddOnDay } from "./AddOnDay";

export default { Normal: <AddOnDay day={sample.today} /> } satisfies Examples;
