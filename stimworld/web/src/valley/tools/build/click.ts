/* click (tool)
   For: what a click does while building.
   Remember: every change can be undone from the toast. */
import { changed } from "../../world/changes";
import { scene } from "../../world/renderer";
import { toast } from "../../world/toast";
import { city, earned, PLAN, PLOT_COST, plotsFor, ROAD_COST, supplies } from "./city";
import { drawCity } from "./draw";
import { buildMarks, buildRing, clearGhost, ghostFor, highlight, removeKey, RING_OK, roadPreview, setBuildMarks, setRoadPreview } from "./marks";
import { draftRoad, pickBuilt, pointOnGround, propOk, recordOf, refundOf, ruinAt, snapNode, tangentAt } from "./place";
import { distanceToRoad, lenOf, pathOf, roadOk } from "./roads";
import { LAY, placeBuilding, saveLayout } from "../edit/layout";

export function buildClick(e: PointerEvent) {
  const c = city();
  if (e.button === 2) { PLAN.start = null; PLAN.bend = null; clearGhost(); ghostFor(); changed(); return; }
  if (!PLAN.tool) { PLAN.sel = pickBuilt(e); highlight(PLAN.sel, RING_OK); changed(); return; }
  if (PLAN.tool === "remove") { const key = pickBuilt(e); if (key) { removeKey(key); return; } const o: any = null;
    if (!o) { const rk = ruinAt(e); if (rk) { LAY.swaps[rk] = "none"; placeBuilding(rk); saveLayout(); buildRing.visible = false; changed(); toast("Ruin cleared", () => { delete LAY.swaps[rk]; placeBuilding(rk); saveLayout(); }); } return; } const [t, r]: any[] = recordOf(o.userData.cityKey), back = refundOf(o.userData.cityKey);
    if (t === "road") { c.roads = c.roads.filter((x) => x !== r); c.zones = c.zones.filter((z) => z.road !== r.id); } else if (t === "zone") c.zones = c.zones.filter((x) => x !== r); else c.props = c.props.filter((x) => x !== r);
    saveLayout(); drawCity(); buildRing.visible = false; changed(); toast(`Removed: ${back} supplies back`); return; }
  const p: any = pointOnGround(e); if (!p) return;
  if (PLAN.tool === "road") { const q: any = snapNode(p);
    if (!PLAN.start) { PLAN.start = q; PLAN.bend = null; PLAN.tan = tangentAt(q); changed(); return; }
    if (PLAN.mode === "curve" && !PLAN.bend) { PLAN.bend = q; changed(); return; }
    const r = draftRoad(q), why = roadOk(r), cost = ROAD_COST(lenOf(pathOf(r)));
    if (why || cost > supplies()) { toast(why || "Not enough supplies yet"); return; }
    c.roads.push({ id: c.nid++, a: r.a, b: r.b, ...(r.c ? { c: r.c } : {}) }); PLAN.start = q; PLAN.bend = null;
    const from = r.c || r.a, tl = Math.hypot(q[0] - from[0], q[1] - from[1]) || 1; PLAN.tan = [(q[0] - from[0]) / tl, (q[1] - from[1]) / tl]; saveLayout(); drawCity(); if (roadPreview) { scene.remove(roadPreview); setRoadPreview(null); } changed(); return; }
  if (PLAN.tool === "zone") { const r = c.roads.map((r): any => [r, distanceToRoad(p[0], p[1], r)]).filter(([, d]) => d < 120).sort((a, b) => a[1] - b[1])[0];
    if (!r) { toast("Click one of your roads"); return; } const plots = plotsFor(r[0]), cost = plots.length * PLOT_COST;
    if (!plots.length) { toast("No room for plots along this road"); return; } if (cost > supplies()) { toast("Not enough supplies yet"); return; }
    c.zones.push({ id: c.nid++, road: r[0].id, at: earned(), plots }); buildMarks.forEach((m) => scene.remove(m)); setBuildMarks([]); saveLayout(); drawCity(); changed(); toast(`Zoned ${plots.length} plots`); return; }
  if ((PLAN.tool === "deco" || PLAN.tool === "service") && PLAN.kind) { const why = propOk(PLAN.kind, p); if (why) { toast(why); return; }
    c.props.push({ id: c.nid++, kind: PLAN.kind, x: p[0], z: p[1], a: +PLAN.a.toFixed(3) }); saveLayout(); drawCity(); changed(); }
}
