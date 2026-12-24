/* RuinCard (panel)
   For: the card for a ruin, or for what stands there since it was cleared.
   Remember: previewing it reclaimed changes nothing. Demolishing and building are StructControls, and are saved. */
import { changed, useValley } from "../world/changes";
import { isReclaimed } from "../world/day";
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
  const done = r.force ?? isReclaimed(r.R);
  return (
    <>
      <CardHead kind={done ? "Reclaimed" : "Abandoned, overgrown"} title={r.R.label}>
        {!done ? "Abandoned and overgrown. Once the colony reclaims it, the overgrowth is cleared and it's rebuilt in timber. Preview it below."
          : r.R.floors >= 2 ? "Cleared, repainted and turned into a vertical forest, with a garden on every balcony. It's part of the colony now."
            : "Cleared, clad in timber and given a garden roof. It's part of the colony now."}
      </CardHead>
      <Actions>
        <PanelButton id="reclaimToggle" onClick={() => { r.force = !done; changed(); }}>{done ? "Preview it abandoned" : "Preview it reclaimed"}</PanelButton>
        {r.force !== undefined && <PanelButton id="reclaimReset" onClick={() => { delete r.force; changed(); }}>Back to real progress</PanelButton>}
      </Actions>
      {S && <StructControls place={P} />}
    </>
  );
}
