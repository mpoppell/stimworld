import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { MedicineSheet } from "./MedicineSheet";

const [morning, allergy, evening] = health.medicines;
const none = () => undefined;
export default {
  "Taken every day": <MedicineSheet medicine={morning} others={[allergy, evening]} onChange={none} onClose={none} onLog={none} onRefill={none} onHide={none} onDelete={none} />,
  "When you need it": <MedicineSheet medicine={allergy} others={[morning]} onChange={none} onClose={none} onLog={none} />,
} satisfies Examples;
