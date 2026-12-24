import type { Examples } from "../../gallery/examples";
import { HudChip } from "./HudChip";

export default {
  Supplies: <HudChip about="supplies">Supplies 212 (+9 today)</HudChip>,
  Dose: <HudChip about="dose">Vitamin D due now</HudChip>,
  Shift: <HudChip about="shift">Shift 24:59</HudChip>,
  Back: <HudChip href="./">Stimworld</HudChip>,
} satisfies Examples;
