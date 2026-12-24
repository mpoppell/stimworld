import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { SidePanel } from "./SidePanel";

export default {
  Normal: <Screen tall={640}><SidePanel /></Screen>,
} satisfies Examples;
