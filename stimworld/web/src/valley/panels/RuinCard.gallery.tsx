import type { Examples } from "../../gallery/examples";
import { cleared, rebuilt, reclaimed, ruin } from "../../gallery/places";
import { RuinCard } from "./RuinCard";

export default {
  Abandoned: <div><RuinCard place={ruin} /></div>,
  Reclaimed: <div><RuinCard place={reclaimed} /></div>,
  Cleared: <div><RuinCard place={cleared} /></div>,
  "Built on": <div><RuinCard place={rebuilt} /></div>,
} satisfies Examples;
