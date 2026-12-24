import type { Examples } from "../../gallery/examples";
import { AccessFields } from "./AccessFields";

export default {
  Normal: <AccessFields kind="task" id={1} title="Paint the fence" assigned={[]} health={false} />,
  "Assigned and Health": <AccessFields kind="thing" id={2} title="Inhaler" assigned={["u-sam"]} health />,
} satisfies Examples;
