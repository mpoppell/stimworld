import type { Examples } from "../../gallery/examples";
import { CheckLine } from "./CheckLine";

export default {
  Ticked: <CheckLine text="Supplier" checked onChange={() => {}} />,
  "With a note": <CheckLine text="Condition" note="your field" checked={false} onChange={() => {}} />,
} satisfies Examples;
