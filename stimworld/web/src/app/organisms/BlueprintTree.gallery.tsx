import type { Examples } from "../../gallery/examples";
import { BlueprintTree } from "./BlueprintTree";

export default { Normal: <BlueprintTree />, "To look at (Assigned)": <BlueprintTree readOnly /> } satisfies Examples;
