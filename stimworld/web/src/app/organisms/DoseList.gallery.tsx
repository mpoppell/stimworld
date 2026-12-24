import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { DoseList } from "./DoseList";

export default {
  Normal: <DoseList doses={health.doses} medicines={health.medicines} onTaken={() => undefined} />,
  "One due now": <DoseList doses={[{ ...health.doses[1], status: "due" }]} medicines={health.medicines} onTaken={() => undefined} />,
  "None today": <DoseList doses={[]} medicines={health.medicines} />,
} satisfies Examples;
