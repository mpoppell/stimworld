import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { RecordDialog } from "./RecordDialog";

const nothing = () => undefined;

export default {
  "A new one": <RecordDialog onSave={nothing} onClose={nothing} />,
  "Changing one": <RecordDialog record={health.records[0]} onSave={nothing} onDelete={nothing} onClose={nothing} />,
} satisfies Examples;
