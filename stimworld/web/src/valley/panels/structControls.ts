/* structControls (panel)
   For: the buttons that clear a spot or build something on it.
   Remember: they're on a ruin's card. */
import { $, esc } from "../world/page";
import { BRIDGE_KINDS } from "../organisms/bridges";
import { BUILD, SITE_KINDS } from "../organisms/homes/kinds";
import { setStruct, structName } from "../organisms/ruins/rebuild";
import { select } from "./card";
import { toast } from "./toast";

export function structControls(P: any) {
  const S = P.struct, kinds = S.bridge ? Object.entries(BRIDGE_KINDS).map(([k2, v]) => [k2, v[0]]) : SITE_KINDS.map((k2) => [k2, BUILD[k2][0]]);
  return `<div class="acts" style="align-items:center">${S.state !== "cleared" ? `<button class="btn" type="button" id="demolish">${S.state === "standing" ? "Demolish" : "Demolish this build"}</button>` : ""}
    <label style="display:flex;gap:8px;align-items:center;font-weight:700">${S.state === "standing" ? "Or replace with" : "Build here"}
      <select id="buildSel" style="min-height:44px;border-radius:12px;padding:0 10px"><option value="">Choose…</option>${kinds.map(([v, n]) => `<option value="${v}"${S.state === v ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    ${S.state !== "standing" ? `<button class="btn" type="button" id="restore">Bring back the original</button>` : ""}</div>`;
}
export function bindStruct(P: any, key: string) {
  const S = P.struct;
  if ($("#demolish")) $("#demolish").onclick = () => { setStruct(S, "cleared"); toast(`Cleared: ${P.title}`); select(key); };
  if ($("#restore")) $("#restore").onclick = () => { setStruct(S, "standing"); select(key); };
  $("#buildSel").onchange = (e: any) => { if (!e.target.value) return; setStruct(S, e.target.value); toast(`Built: ${structName(S)}`); select(key); };
}
