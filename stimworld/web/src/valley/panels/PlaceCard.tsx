/* PlaceCard (panel)
   For: the card for any place that isn't a task or a ruin, such as the clinic or the power plant.
   Remember: the place says what's on it, where it's made: its facts, its note, its link and its sizes to preview. */
import { changed, useValley } from "../world/changes";
import { DATA } from "../world/day";
import { safeHref } from "../world/page";
import type { Place } from "../world/types";
import { PanelButton } from "../atoms/PanelButton";
import { Actions } from "../molecules/Actions";
import { Facts } from "../molecules/Facts";
import { CardHead } from "./CardHead";
import styles from "./CardHead.module.css";
import { StructControls } from "./StructControls";
import { takeDose } from "./wellbeing";

export function PlaceCard({ place: P }: { place: Place }) {
  useValley();
  const due = P.doses ? DATA.doses.filter((x) => x.due && !x.taken) : [], href = P.link && safeHref(P.link.href), tiers = P.tiers;
  return (
    <>
      <CardHead kind={P.kind} title={P.title} />
      {P.body && <Facts rows={P.body()} />}
      {due.length > 0 && <Actions>{due.map((x) => <PanelButton key={x.tracker ?? x.name} kind="main" onClick={() => takeDose(x.tracker)}>{x.name} taken</PanelButton>)}</Actions>}
      <p className={styles.words}>{P.note}</p>
      {P.open && <Actions><PanelButton kind="main" onClick={P.open.fn}>{P.open.label}</PanelButton></Actions>}
      {P.link && href && <Actions><PanelButton kind={P.doses ? "outline" : "main"} href={href} top={P.link.top}>{P.link.label}</PanelButton></Actions>}
      {tiers && (
        <Actions label="Preview tiers">
          {[1, 2, 3].map((k) => <PanelButton key={k} kind={k === tiers.get() ? "main" : "outline"} aria-pressed={k === tiers.get()} onClick={() => { tiers.set(k); changed(); }}>Tier {k}</PanelButton>)}
          {tiers.previewing() && <PanelButton onClick={() => { tiers.set(0); changed(); }}>Back to real progress</PanelButton>}
        </Actions>
      )}
      {P.struct && <StructControls place={P} />}
    </>
  );
}
