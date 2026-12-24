/* AddBlock (tool)
   For: adding a building: pick its kind here, then tap the map.
   Remember: the tap itself is dropNew, in placing. */
import { changed, useValley } from "../../world/changes";
import { EDIT } from "../../world/view";
import { BackLink } from "../../atoms/BackLink";
import { Kicker } from "../../atoms/Kicker";
import { PanelButton } from "../../atoms/PanelButton";
import { Actions } from "../../molecules/Actions";
import { BUILD, SITE_KINDS } from "../../organisms/homes/kinds";
import styles from "./EditorPart.module.css";
import { backToList, setTool } from "./tools";

export function AddBlock() {
  useValley();
  return (
    <>
      <BackLink id="edBack" className={styles.back} onClick={backToList}>All models</BackLink>
      <Kicker>Add a building</Kicker>
      <h3 className={styles.title}>{EDIT.addKind ? "Tap the map where it goes" : "What kind?"}</h3>
      <Actions kind="close">
        {SITE_KINDS.map((k) => <PanelButton key={k} size="compact" kind={EDIT.addKind === k ? "main" : "outline"} data-add={k} aria-pressed={EDIT.addKind === k} onClick={() => { EDIT.addKind = k; changed(); }}>{BUILD[k][0]}</PanelButton>)}
      </Actions>
      <Actions kind="close"><PanelButton size="compact" onClick={() => setTool("look")}>Cancel</PanelButton></Actions>
    </>
  );
}
