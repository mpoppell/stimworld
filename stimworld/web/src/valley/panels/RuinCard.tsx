/* RuinCard (panel)
   For: the card for a ruin, or for what stands there since it was cleared.
   Remember: reclaiming costs supplies and is saved with your town; undoing it gives them back. Previewing is in Edit. */
import { changed, useValley } from "../world/changes";
import { SUPPLY } from "../world/day";
import { isReclaimed, reclaimCost, setReclaimed } from "../world/reclaim";
import { toast } from "../world/toast";
import type { Place } from "../world/types";
import { PanelButton } from "../atoms/PanelButton";
import { Actions } from "../molecules/Actions";
import { structName } from "../organisms/ruins/rebuild";
import { CardHead } from "./CardHead";
import { StructControls } from "./StructControls";

export function RuinCard({ place: P }: { place: Place }) {
  useValley();
  const S = P.struct, r = P.ruin;
  if (S && S.state !== "standing") {
    return (
      <>
        <CardHead kind={S.state === "cleared" ? "Cleared" : "Built by the colony"} title={structName(S) ?? ""}>
          {S.state === "cleared" ? "The rubble's gone. Choose what to build here." : `Where ${P.title!.toLowerCase()} stood.`}
        </CardHead>
        <StructControls place={P} />
      </>
    );
  }
  if (!r) return null;
  const done = isReclaimed(r.R), cost = reclaimCost(r.R), have = SUPPLY.n ?? 0, short = cost - have;
  const reclaim = (on: boolean) => { setReclaimed(r.R, on); changed(); if (!on) toast(`${r.R.label} is overgrown again. ${cost} supplies back.`); };
  return (
    <>
      <CardHead kind={done ? "Reclaimed" : "Abandoned, overgrown"} title={r.R.label}>
        {!done ? `The colony can clear the overgrowth and rebuild it in timber for ${cost} supplies.`
          : r.R.floors >= 2 ? "Cleared, repainted and turned into a vertical forest, with a garden on every balcony. It's part of the colony now."
            : "Cleared, clad in timber and given a garden roof. It's part of the colony now."}
      </CardHead>
      <Actions centred>
        {!done && short <= 0 && <PanelButton id="reclaim" kind="main" onClick={() => reclaim(true)}>{`Reclaim it for ${cost} supplies`}</PanelButton>}
        {!done && short > 0 && <span id="reclaimShort">{`You have ${have} supplies. Finish tasks to earn ${short} more.`}</span>}
        {done && <PanelButton id="unreclaim" onClick={() => reclaim(false)}>{`Let it go wild again (${cost} back)`}</PanelButton>}
      </Actions>
      {S && <StructControls place={P} />}
    </>
  );
}
