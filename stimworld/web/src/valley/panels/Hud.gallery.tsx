import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { Hud } from "./Hud";

export default {
  Normal: <Screen wide={760} tall={320}><Hud onBuild={() => {}} onEdit={() => {}}>{null}</Hud></Screen>,
} satisfies Examples;
