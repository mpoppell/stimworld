import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { MedicineSupply } from "./MedicineSupply";

export default {
  Tracked: <MedicineSupply supply={health.medicines[0].details.supply} countedAs="tablet" onChange={() => undefined} />,
  "Not tracked": <MedicineSupply supply={health.medicines[1].details.supply} countedAs="pill" onChange={() => undefined} />,
} satisfies Examples;
