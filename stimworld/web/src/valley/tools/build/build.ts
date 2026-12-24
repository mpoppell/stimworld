/* build (tool)
   For: opening and closing Build.
   Remember: it shares the camera with Edit. */
import { SUPPLY } from "../../world/day";
import { $ } from "../../world/page";
import { canvas } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { select } from "../../panels/card";
import { toast } from "../../panels/toast";
import { chooseTool, drawBar } from "./bar";
import { city, DAY_OF_WORK, PLAN, supplies } from "./city";
import { buildClick } from "./click";
import { drawCity } from "./draw";
import { buildHover } from "./hover";
import { clearGhost, ghost, ghostFor, highlight, removeKey } from "./marks";
import { closeEditor } from "../edit/editor";
import { applyAll, saveLayout } from "../edit/layout";

function enterBuild() { if (PLAN.on) return; if (EDIT.on) closeEditor(); PLAN.on = true; EDIT.cityOn = true; document.body.classList.add("building"); select(null); chooseTool(null); $("#bbDone").focus(); }
export function exitBuild() { if (!PLAN.on) return; PLAN.on = false; EDIT.cityOn = false; PLAN.sel = null; highlight(null); clearGhost(); PLAN.tool = null; document.body.classList.remove("building"); $("#buildBtn").focus(); }
EDIT.cityHover = buildHover;
 EDIT.cityClick = buildClick;
 EDIT.refreshSupplies = () => { SUPPLY.n = supplies(); drawCity(); if (PLAN.on) drawBar(); };
EDIT.cityKey = (k: any, shift: any) => { if (k === "Escape") { if (PLAN.start || PLAN.kind || PLAN.tool) { PLAN.start ? ((PLAN.start = null), (PLAN.bend = null)) : chooseTool(null); clearGhost(); ghostFor(); drawBar(); } else exitBuild(); return true; }
  if ((k === "Delete" || k === "Backspace") && PLAN.sel) { removeKey(PLAN.sel); return true; }
  if (k === "r" || k === "R") { PLAN.a += ((shift ? -1 : 1) * Math.PI) / 8; if (ghost) ghost.rotation.y = PLAN.a; return true; } return false; };
export function startBuild() {
  $("#buildBtn").onclick = enterBuild;  $("#bbDone").onclick = exitBuild;
  $("#bbSample").onclick = () => { city().extra += DAY_OF_WORK; saveLayout(); drawCity(); drawBar(); toast("Sample: a day's work added"); };
  canvas.addEventListener("contextmenu", (e) => { if (PLAN.on) e.preventDefault(); });
  applyAll();
}
