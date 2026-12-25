import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { RefillDialog } from "./RefillDialog";

export default {
  Normal: <RefillDialog medicine={health.medicines[0]} onSave={() => undefined} onClose={() => undefined} />,
} satisfies Examples;
