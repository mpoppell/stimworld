/* StructControls (panel)
   For: clearing a spot, building something on it, and bringing back what was there.
   Remember: what you choose is kept in this browser. */
import { changed } from "../world/changes";
import { toast } from "../world/toast";
import type { Place } from "../world/types";
import { PanelButton } from "../atoms/PanelButton";
import { PanelSelect } from "../atoms/PanelSelect";
import { Actions } from "../molecules/Actions";
import { BRIDGE_KINDS } from "../organisms/bridges";
import { BUILD, SITE_KINDS } from "../organisms/homes/kinds";
import { setStruct, structName } from "../organisms/ruins/rebuild";
import styles from "./StructControls.module.css";

export function StructControls({ place: P }: { place: Place }) {
  const S = P.struct!, standing = S.state === "standing";
  const kinds = S.bridge ? Object.entries(BRIDGE_KINDS).map(([value, v]) => ({ value, text: v[0] as string })) : SITE_KINDS.map((value) => ({ value, text: BUILD[value][0] as string }));
  const set = (state: string, say?: () => string) => { setStruct(S, state); changed(); if (say) toast(say()); };
  return (
    <Actions centred>
      {S.state !== "cleared" && <PanelButton id="demolish" onClick={() => set("cleared", () => `Cleared: ${P.title}`)}>{standing ? "Demolish" : "Demolish this build"}</PanelButton>}
      <label className={styles.build}>
        {standing ? "Or replace with" : "Build here"}{" "}
        <PanelSelect id="buildSel" kind="card" choices={[{ value: "", text: "Choose…" }, ...kinds]} value={kinds.some((k) => k.value === S.state) ? S.state : ""} onPick={(v) => { if (v) set(v, () => `Built: ${structName(S)}`); }} />
      </label>
      {!standing && <PanelButton id="restore" onClick={() => set("standing")}>Bring back the original</PanelButton>}
    </Actions>
  );
}
