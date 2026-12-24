import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { MedicalRecords } from "./MedicalRecords";

export default {
  Normal: <MedicalRecords records={health.records} onOpen={() => undefined} onAdd={() => undefined} />,
  "Nothing yet": <MedicalRecords records={[]} onAdd={() => undefined} />,
} satisfies Examples;
