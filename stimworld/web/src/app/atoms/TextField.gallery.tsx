import type { Examples } from "../../gallery/examples";
import { TextField } from "./TextField";

const onText = () => {};

export default {
  Normal: <TextField label="Name" value="Paint the fence" onText={onText} />,
  Big: <TextField label="Title" size="big" value="Paint the fence" onText={onText} />,
  "A long one": <TextField label="Notes" rows={4} value="Two coats" onText={onText} />,
  "A day": <TextField label="Planned for" type="date" value="2026-12-24" onText={onText} />,
  "Changed, not sent yet": <TextField label="Title" pending value="Paint the gate" onText={onText} />,
} satisfies Examples;
