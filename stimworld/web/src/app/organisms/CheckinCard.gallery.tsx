import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { CheckinCard } from "./CheckinCard";

export default {
  "Part answered": <CheckinCard checkin={health.checkin} onAnswer={() => undefined} />,
  "Not started": <CheckinCard checkin={{ questions: health.checkin.questions.map((q) => ({ ...q, chosen: [] })) }} />,
} satisfies Examples;
