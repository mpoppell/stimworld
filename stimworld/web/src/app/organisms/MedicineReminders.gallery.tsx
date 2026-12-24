import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { MedicineReminders } from "./MedicineReminders";

const s = health.medicines[0].details.schedule;
export default {
  "Hard to miss": <MedicineReminders schedule={s} onChange={() => undefined} />,
  "My way, announced": <MedicineReminders schedule={{ ...s, nag: "custom", announce: true }} onChange={() => undefined} />,
} satisfies Examples;
