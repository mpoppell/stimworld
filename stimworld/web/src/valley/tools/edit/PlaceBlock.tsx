/* PlaceBlock (tool)
   For: moving, turning, raising, swapping and removing the building that's picked.
   Remember: the land and the showcase yard don't move, so it shows nothing for them. */
import { useValley } from "../../world/changes";
import type { Asset } from "../../world/types";
import { EDIT } from "../../world/view";
import { PanelButton } from "../../atoms/PanelButton";
import { PanelSelect } from "../../atoms/PanelSelect";
import { Actions } from "../../molecules/Actions";
import { BUILD, SITE_KINDS } from "../../organisms/homes/kinds";
import styles from "./EditorPart.module.css";
import { LAY } from "./layout";
import own from "./PlaceBlock.module.css";
import { putBack, removeAdded, swapFor } from "./placing";
import { setTool } from "./tools";

export function PlaceBlock({ asset: a }: { asset: Asset }) {
  useValley();
  if (!a.bkey || a.yard) return null;
  const m = LAY.moves[a.bkey], moved = m && (m.dx || m.dz || m.a || m.dy), lift = (m && m.dy) || 0;
  const kinds = SITE_KINDS.map((value) => ({ value, text: BUILD[value][0] as string }));
  const by = (step: number) => (e: { shiftKey: boolean }) => EDIT.lift(step / (e.shiftKey ? 5 : 1));
  return (
    <>
      <div className={styles.label}>Place it</div>
      <Actions kind="close">
        <PanelButton size="compact" id="edMove" kind={EDIT.moving ? "main" : "outline"} aria-pressed={!!EDIT.moving} onClick={() => setTool(EDIT.moving ? "look" : "move")}>Move</PanelButton>
        <PanelButton size="compact" onClick={() => EDIT.turn(-1)}>Turn left</PanelButton>
        <PanelButton size="compact" onClick={() => EDIT.turn(1)}>Turn right</PanelButton>
      </Actions>
      <Actions kind="close" label="Height" centred>
        <PanelButton size="compact" title="Lower it (Q; Shift for 1)" onClick={by(-5)}>Lower</PanelButton>
        <span className={own.height} data-part="height" aria-live="polite">{lift > 0 ? "+" : ""}{lift} above the ground</span>
        <PanelButton size="compact" title="Raise it (E; Shift for 1)" onClick={by(5)}>Raise</PanelButton>
      </Actions>
      {!!moved && <Actions kind="close"><PanelButton size="compact" onClick={() => putBack(a)}>Put it back</PanelButton></Actions>}
      {EDIT.moving && <p className={`${styles.words} ${own.hint}`}>Drag it on the map to move it. Switch to Look to orbit the view again.</p>}
      {a.added ? (
        <>
          <label className={styles.label}>Building <PanelSelect id="edSwap" kind="wide" choices={kinds} value={a.added.kind} onPick={(kind) => swapFor(a, kind)} /></label>
          <Actions kind="close"><PanelButton size="compact" onClick={() => removeAdded(a)}>Remove it</PanelButton></Actions>
        </>
      ) : a.swap && (
        <label className={styles.label}>Replace with <PanelSelect id="edSwap" kind="wide" value={LAY.swaps[a.bkey] || ""} onPick={(kind) => swapFor(a, kind)}
          choices={[{ value: "", text: "Keep the original" }, ...kinds, { value: "none", text: "Nothing: clear the lot" }]} /></label>
      )}
    </>
  );
}
