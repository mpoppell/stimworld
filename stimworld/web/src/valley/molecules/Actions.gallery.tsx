import type { Examples } from "../../gallery/examples";
import { PanelButton } from "../atoms/PanelButton";
import { Actions } from "./Actions";

export default {
  Normal: <Actions><PanelButton kind="main">Finish it</PanelButton><PanelButton>Focus on it</PanelButton></Actions>,
  Close: <Actions kind="close" label="Verdict" oneLine><PanelButton size="compact">Looks right</PanelButton><PanelButton size="compact">Needs work</PanelButton></Actions>,
  Joined: <Actions kind="joined"><PanelButton kind="main" size="small">Taken</PanelButton><PanelButton size="small">Snooze</PanelButton></Actions>,
} satisfies Examples;
