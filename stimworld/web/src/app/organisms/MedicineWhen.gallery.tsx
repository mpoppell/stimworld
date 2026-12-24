import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { MedicineWhen } from "./MedicineWhen";

const [morning, allergy, evening] = health.medicines;
export default {
  "At set times": <MedicineWhen medicine={morning} others={[allergy, evening]} onChange={() => undefined} />,
  "After a dose, some days": <MedicineWhen medicine={{ ...evening, details: { ...evening.details, schedule: { ...evening.details.schedule, mode: "after", days: { mode: "weekdays", weekdays: [0, 2, 4], every: 2 } } } }} others={[morning]} onChange={() => undefined} />,
  "No reminders": <MedicineWhen medicine={allergy} others={[morning]} onChange={() => undefined} />,
} satisfies Examples;
