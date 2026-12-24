/* openClose (tool)
   For: opening and closing Edit.
   Remember: closing puts everything back as it was, apart from what you moved. */
import { changed } from "../../world/changes";
import { select } from "../../world/select";
import type { Choice } from "../../world/types";
import { EDIT, fly, goal, HOME } from "../../world/view";
import { lightChosenTime } from "../../land/light";
import { yard } from "../../organisms/yard";
import { exitBuild } from "../build/build";
import { PLAN } from "../build/city";
import { setHour } from "./hour";
import { byId, fillCatalogue } from "./models";
import { chooseModel } from "./show";
import { syncTools } from "./tools";

export function openEditor(sel?: Choice | null) {
  if (EDIT.on) return; if (PLAN.on) exitBuild(); EDIT.on = true; select(null); yard.visible = true;
  fillCatalogue(); let h0 = 13; try { const v = parseFloat(localStorage.getItem("landfall-edit-hour")!); if (v >= 0 && v <= 24) h0 = v; } catch (e) {} setHour(EDIT.hour ?? h0);
  let s = sel; if (!s) try { s = JSON.parse(localStorage.getItem("landfall-edit-sel") || "null"); } catch (e) {}
  if (s && s.item && !byId[s.item]) s = null;
  chooseModel(s || { type: "land" });
}
export function closeEditor() {
  if (!EDIT.on) return; EDIT.tool = "look"; syncTools(); chooseModel(null, false); EDIT.on = false; yard.visible = false; EDIT.spin = false;
  lightChosenTime(); fly(HOME); goal.pitch = Math.max(0.22, goal.pitch);
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  changed();
}
export function openFromAddress() {
  if (/^#edit/.test(location.hash)) { const rest = decodeURIComponent(location.hash.slice(6)); setTimeout(() => openEditor(rest ? (rest.startsWith("type:") ? (([t, g]) => (g ? { type: t, group: g } : { type: t }))(rest.slice(5).split("|")) : { item: rest }) : null), 0); }
}
