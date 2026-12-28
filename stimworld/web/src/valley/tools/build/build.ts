/* build (tool)
   For: opening and closing Build.
   Remember: it shares the camera with Edit. */
import { changed } from "../../world/changes";
import { SUPPLY } from "../../world/day";
import { canvas } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { select } from "../../world/select";
import { toast } from "../../world/toast";
import { RECLAIM } from "../../world/reclaim";
import { city, DAY_OF_WORK, PLAN, supplies } from "./city";
import { buildClick } from "./click";
import { drawCity } from "./draw";
import { buildHover } from "./hover";
import { clearGhost, ghost, ghostFor, highlight, markAll, removeKey } from "./marks";
import { closeEditor } from "../edit/openClose";
import { applyAll, saveLayout } from "../edit/layout";

export function enterBuild() { if (PLAN.on) return; if (EDIT.on) closeEditor(); PLAN.on = true; EDIT.cityOn = true; select(null); chooseTool(null); }
export function exitBuild() { if (!PLAN.on) return; PLAN.on = false; EDIT.cityOn = false; PLAN.sel = null; highlight(null); clearGhost(); PLAN.tool = null; changed(); }
export function chooseTool(t: string | null) { PLAN.sel = null; highlight(null); PLAN.tool = t; PLAN.kind = null; PLAN.start = null; PLAN.bend = null; PLAN.tan = null; PLAN.msg = ""; clearGhost(); if (t === "deco") PLAN.kind = "oak"; if (t === "service") PLAN.kind = "market"; ghostFor(); markAll(); changed(); }
/** With no Stimworld to earn from: a day's worth of supplies, to see homes grow. */
export function addSampleDay() { city().extra += DAY_OF_WORK; saveLayout(); drawCity(); toast("Sample: a day's work added"); }
export function turnGhost(by = 1) { PLAN.a += (by * Math.PI) / 8; if (ghost) ghost.rotation.y = PLAN.a; }
EDIT.build = enterBuild;
EDIT.cityHover = buildHover;
 EDIT.cityClick = buildClick;
 EDIT.refreshSupplies = () => { SUPPLY.n = supplies(); drawCity(); };
RECLAIM.save = (keys) => { city().reclaimed = keys; saveLayout(); EDIT.refreshSupplies!(); };
EDIT.cityKey = (k: any, shift: any) => { if (k === "Escape") { if (PLAN.start || PLAN.kind || PLAN.tool) { PLAN.start ? ((PLAN.start = null), (PLAN.bend = null)) : chooseTool(null); clearGhost(); ghostFor(); changed(); } else exitBuild(); return true; }
  if ((k === "Delete" || k === "Backspace") && PLAN.sel) { removeKey(PLAN.sel); return true; }
  if (k === "r" || k === "R") { turnGhost(shift ? -1 : 1); return true; } return false; };
export function startBuild() {
  canvas.addEventListener("contextmenu", (e) => { if (PLAN.on) e.preventDefault(); });
  applyAll();
}
