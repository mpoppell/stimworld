import type { Examples } from "../../gallery/examples";
import { PanelButton } from "./PanelButton";

export default {
  Outline: <PanelButton>Reopen</PanelButton>,
  Main: <PanelButton kind="main">Finish it</PanelButton>,
  Narrow: <PanelButton size="narrow">Back to the game</PanelButton>,
  Compact: <PanelButton size="compact">Frame it</PanelButton>,
  Small: <PanelButton size="small">Snooze</PanelButton>,
  Tiny: <PanelButton size="tiny">+1 glass</PanelButton>,
  Link: <PanelButton href="./">Open Wellbeing</PanelButton>,
} satisfies Examples;
