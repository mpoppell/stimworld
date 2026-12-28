import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { REPLAY } from "../world/replay";
import { SAMPLE_WEEK } from "./ReplayBar.gallery";
import { ReplayCard } from "./ReplayCard";

REPLAY.handled = { 2: "Planned for next week" };
export default {
  "At the end of a week": <Screen tall={520}><ReplayCard week={SAMPLE_WEEK} /></Screen>,
} satisfies Examples;
