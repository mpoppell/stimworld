import type { Examples } from "../../gallery/examples";
import { PanelTab } from "./PanelTab";

export default {
  Build: <PanelTab>Build</PanelTab>,
  Open: <PanelTab aria-expanded><span aria-hidden="true">⚙</span> Settings</PanelTab>,
  Low: <PanelTab size="low">Today's tasks</PanelTab>,
} satisfies Examples;
