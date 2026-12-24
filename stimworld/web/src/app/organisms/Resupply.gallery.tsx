import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { Resupply } from "./Resupply";

export default {
  Normal: <Resupply medicines={health.medicines} onOpen={() => undefined} />,
  "Nothing tracked": <Resupply medicines={[health.medicines[1]]} />,
} satisfies Examples;
