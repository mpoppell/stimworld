/* blueprint (state)
   For: how the Blueprint is being looked at: as a tree, a table or the floor map.
   Remember: this browser keeps the choice. */
import { changed, ui } from "./store";

export type BlueprintMode = "tree" | "table" | "map";

export function blueprintMode(): BlueprintMode {
  if (!ui.bpMode) { try { ui.bpMode = localStorage.getItem("sw-bp-mode"); } catch { /* not kept here */ } }
  return (ui.bpMode ??= "tree");
}
export function setBlueprintMode(mode: BlueprintMode): void {
  ui.bpMode = mode;
  try { localStorage.setItem("sw-bp-mode", mode); } catch { /* not kept here */ }
  changed();
}
