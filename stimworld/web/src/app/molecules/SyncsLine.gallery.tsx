import type { Examples } from "../../gallery/examples";
import { SyncsLine } from "./SyncsLine";

export default {
  Normal: <SyncsLine syncs={[{ app: "Home Assistant", how: "auto", fields: ["title"], what: "The title, both ways" }, { app: "Wellbeing", how: "in", fields: [], what: "It made this task" }]} />,
} satisfies Examples;
