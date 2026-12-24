import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { MedicineCard } from "./MedicineCard";

const [morning, allergy, evening] = health.medicines;
const dosesOf = (id: number) => health.doses.filter((d) => d.medicine_id === id);
export default {
  "Running low": <MedicineCard medicine={morning} doses={dosesOf(1)} onLog={() => undefined} onRefill={() => undefined} />,
  "Nearly out": <MedicineCard medicine={evening} doses={dosesOf(3)} onLog={() => undefined} onRefill={() => undefined} />,
  "When you need it": <MedicineCard medicine={allergy} doses={[]} onLog={() => undefined} />,
  "Supply not tracked": <MedicineCard medicine={{ ...allergy, left: null, runs_out: null, days_left: null }} doses={[]} onLog={() => undefined} />,
} satisfies Examples;
