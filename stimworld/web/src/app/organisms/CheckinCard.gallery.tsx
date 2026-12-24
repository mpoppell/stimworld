import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { CheckinCard } from "./CheckinCard";

export default {
  "Part answered": <CheckinCard checkin={health.checkin} onMood={() => undefined} onAnswer={() => undefined} />,
  "Not started": <CheckinCard checkin={{ mood: null, questions: health.checkin.questions.map((q) => ({ ...q, value: null })) }} />,
} satisfies Examples;
