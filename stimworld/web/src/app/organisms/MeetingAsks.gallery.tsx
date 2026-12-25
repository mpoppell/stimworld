import type { Examples } from "../../gallery/examples";
import { MeetingAsks } from "./MeetingAsks";

const ask = (id: number, task: string, meeting: string) => ({ connection_id: id, task_id: id, task_title: task, meeting_id: id, meeting_title: meeting });

export default {
  "One question": <MeetingAsks asks={[ask(1, "Start the new cream", "Dermatologist")]} onAnswer={() => undefined} />,
  "Two questions": <MeetingAsks asks={[ask(1, "Hang the gate", "Planning"), ask(2, "Send the quote", "Standup with the builders")]} onAnswer={() => undefined} />,
} satisfies Examples;
