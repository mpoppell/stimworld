/* models (tool)
   For: the list of every model, in groups, as Edit shows it.
   Remember: it's made again each time Edit opens. */
import * as THREE from "three";
import { PICK_ONLY, places } from "../../world/places";
import { renderer, scene } from "../../world/renderer";
import type { Model } from "../../world/types";
import { EDIT, HOME } from "../../world/view";
import { DECOR_NAMES } from "../../atoms/merge";
import { birds, clouds } from "../../land/air";
import { BACKDROP } from "../../land/backdrop";
import { GRASS } from "../../land/grass";
import { ground } from "../../land/ground";
import { BRIDGE_KINDS } from "../../organisms/bridges";
import { dee } from "../../organisms/dee";
import { folk } from "../../organisms/folk/folk";
import { BUILD } from "../../organisms/homes/kinds";
import { lanterns } from "../../organisms/lanterns";
import { WALLS } from "../../organisms/ruins/list";
import { structName, STRUCTS } from "../../organisms/ruins/rebuild";
import { yard, YARD_ITEMS } from "../../organisms/yard";
import { CITY } from "../build/city";
import { setHour } from "./hour";
import { ADDED, LAY, ORIG, REPL, startOf } from "./layout";
import { ALWAYS_SHOWN } from "./state";

/* the catalogue: built fresh each time the editor opens, so newly built homes and tasks are in it */
export const MODEL_TYPES = [
  ["land", "Sky and land", "The sky through the day and night, the aurora, the painted hills and mist, the river, the ground and the grass. Drag the time to see each light."],
  ["abandoned", "Abandoned buildings", "Plain concrete with grime streaks under the roofline, ivy only at a corner here and there, a few moss clumps; farm ruins with painted vines; broken walls standing in the open."],
  ["reclaimed", "Reclaimed buildings", "Vertical forests: a regular grid of framed windows lined up with the floors, staggered timber balconies with planter boxes. Single storeys: lapped timber, framed windows, flower boxes. Every window lights up at dusk and night."],
  ["homes", "New homes", "One of each kind of home the colony can build, in the showcase yard, plus any you've built in the valley. Real materials, framed river-glass windows, a proper door, a roof that matches the walls."],
  ["bridges", "Bridges", "The valley's two crossings, and each kind the colony can build, in the showcase yard. Dark timber throughout."],
  ["landmarks", "Colony landmarks", "The hauler, the power plant, the clinic, the meeting plaza, the station, the spring and your house."],
  ["roads", "Roads, rail and props", "Roads and sidewalks, the old railway and its carriage, wrecked cars, signs, the windpump, and the cables between tasks that depend on each other."],
  ["nature", "Trees and people", "Every tree and bush in the valley, one of each kind in the showcase yard, the colonists and Dee."],
  ["other", "Not sorted yet", "Things in the scene that aren't in the catalogue yet."],
];
export const typeName = Object.fromEntries(MODEL_TYPES.map(([id, n]) => [id, n]));
export let ASSETS: any[] = [], byId: Record<string, any> = {}, owner = new Map();
const lookFrom = (x: number, y: number, z: number, yaw: number, pitch: number, dist: number) => () => ({ target: new THREE.Vector3(x, y, z), yaw, pitch, dist });
export function fillCatalogue() {
  ASSETS = []; byId = {}; owner = new Map();
  const FIXED = new Set(["roads", "city", "trees", "folk", "dee"]);
  const add = (type: string, id: string, name: string, objs: (Model | null | undefined)[], extra: any = {}): any => { objs = objs.filter(Boolean); if (!objs.length) return null;
    if (!extra.bkey && !extra.yard && type !== "land" && !FIXED.has(id)) extra = { ...extra, bkey: "m:" + id };
    const a = { type, id, name, objs, ...extra }; ASSETS.push(a); byId[id] = a; objs.forEach((o) => { if (!owner.has(o)) owner.set(o, []); owner.get(o).push(a); }); return a; };
  const tagged = (t: string) => scene.children.filter((o) => o.userData.asset === t);
  const skyView = lookFrom(-120, 700, -1300, -0.16, 0.06, 2600), valley = () => ({ target: HOME.target.clone(), yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist });
  add("land", "sky", "Sky, sun and clouds", [birds, ...clouds], { view: skyView, plinth: false, note: "The painted sky, sun, clouds and the birds at dusk. Drag the time to see dawn, day, dusk and night." });
  add("land", "aurora", "Aurora", [birds, ...clouds], { view: lookFrom(-120, 1500, -1600, -0.16, -0.22, 3000), plinth: false, enter: () => setHour(23), note: "Lights the sky at night and tints the town green. Set to 11pm when you open it." });
  add("land", "backdrop", "Hills and mist", BACKDROP.map((L) => L.m), { view: valley, plinth: false, note: "The painted rings of hills and mist round the valley, blended and softly blurred." });
  add("land", "river", "River", tagged("river"), { view: lookFrom(0, 0, 150, -0.16, 0.5, 2600), plinth: false });
  add("land", "terrain", "Ground", [ground], { view: valley, plinth: false, note: "The valley floor, painted green where the colony has claimed it." });
  add("land", "grass", "Grass", GRASS, { view: lookFrom(-420, 0, 260, -0.4, 0.35, 900), plinth: false });
  const ruinKeys = Object.keys(places).filter((k) => k.startsWith("ruin:") && places[k].ruin).sort((a, b) => { const A = places[a].ruin!.R, B = places[b].ruin!.R; return (B.farm ? 9 : B.floors) - (A.farm ? 9 : A.floors) || A.name.localeCompare(B.name); });
  ruinKeys.forEach((k) => { const P = places[k], r = P.ruin!, R = r.R, n = k.slice(5), objs = [P.group, r.fWild, r.fKept];
    const force = (v: any) => () => { r.force = v; r.k = v ? 1 : 0; renderer.shadowMap.needsUpdate = true; }, unforce = () => { delete r.force; };
    add("abandoned", "aban:" + n, R.label, objs, { group: R.type.name, place: k, bkey: k, swap: true, sub: R.variant, enter: force(false), leave: unforce, shown: () => r.k < 0.5, twin: "recl:" + n, twinLabel: "Preview it reclaimed" });
    add("reclaimed", "recl:" + n, R.label, objs, { group: R.type.name, place: k, bkey: k, swap: true, sub: R.farm ? "Farm" : `${R.size}, ${R.floors >= 2 ? "vertical forest" : "timber rebuild"}`, enter: force(true), leave: unforce, shown: () => r.k >= 0.5, twin: "aban:" + n, twinLabel: "Preview it abandoned" }); });
  YARD_ITEMS.ruins.forEach(({ T, wild, kept }) => { // one of each type, abandoned and reclaimed, in the showcase yard
    add("abandoned", "showruin:" + T.id, T.name + ", showcase", [wild], { group: T.name, sub: "The model every " + T.name.toLowerCase() + " is built from", note: T.note, yard: true });
    add("reclaimed", "showrecl:" + T.id, T.name + ", showcase", [kept], { group: T.name, sub: "Reclaimed, in the showcase yard", note: T.note, yard: true }); });
  ASSETS.forEach((a) => { if (a.group && !a.note && /^(aban|recl):/.test(a.id)) { const R = places[a.place].ruin!.R; a.note = R.type.note; } });
  WALLS.forEach((wl, i) => add("abandoned", "walls:" + i, "Broken walls " + (i + 1), [wl.g], { group: "Broken walls", place: "walls:" + i, bkey: "walls:" + i, swap: true, sub: "A stretch of wall left standing in the open" }));
  YARD_ITEMS.homes.forEach(({ kind, obj }) => add("homes", "home:" + kind, BUILD[kind][0], [obj], { sub: "Showcase yard", yard: true }));
  Object.values(STRUCTS).forEach((S) => { if (S.built && !S.bridge) add("homes", "built:" + S.key, structName(S)!, [S.built], { bkey: "built:" + S.key, sub: "Built in the valley" }); });
  Object.keys(places).filter((k) => k.startsWith("bridge:")).forEach((k) => add("bridges", k, places[k].title!.replace(/^The /, "").replace(/^./, (c) => c.toUpperCase()), [places[k].group], { sub: "In the valley" }));
  Object.values(STRUCTS).forEach((S) => { if (S.built && S.bridge) add("bridges", "built:" + S.key, structName(S)!, [S.built], { sub: "Built in the valley" }); });
  YARD_ITEMS.bridges.forEach(({ kind, obj }) => add("bridges", "showbridge:" + kind, BRIDGE_KINDS[kind][0], [obj], { sub: "Showcase yard", yard: true }));
  [["ship", "The hauler"], ["stores", "Supplies"], ["power", "Power plant"], ["clinic", "Wellbeing clinic"], ["plaza", "Meeting place"], ["station", "Station"], ["oasis", "The spring"], ["home", "Your house"]].forEach(([k, name]) => {
    const P = places[k]; if (!P) return;
    const extra: any = { sub: P.kind || "" };
    if (P.preview) extra.preview = P.preview;
    if (P.tiers) extra.variants = [1, 2, 3].map((v) => ({ label: "Tier " + v, on: () => P.tiers.get() === v, set: () => { P.tiers.set(v); EDIT.restore.push(() => P.tiers.set(0)); } }));
    add("landmarks", k, name, [P.group], { place: k, bkey: k, ...extra }); });
  add("roads", "roads", "Roads and sidewalks", tagged("roads"), { view: lookFrom(380, 0, 200, 0.3, 0.45, 900) });
  Object.entries(DECOR_NAMES).forEach(([k, name]) => add("roads", "prop:" + k, name, tagged("props:" + k), { sub: ["cars", "poles", "rubble"].includes(k) ? "All of them together" : "" }));
  add("roads", "props", "Other props", tagged("props"));
  add("roads", "city", "Your roads and builds", [CITY], { view: valley, note: "Everything you've built in Build mode: roads, zoned plots and the homes growing on them, decorations and services." });
  add("nature", "trees", "Every tree and bush", tagged("trees"), { sub: "Merged into one model", view: valley });
  YARD_ITEMS.trees.forEach(({ name, obj }) => add("nature", "tree:" + name, name, [obj], { sub: "Showcase yard", yard: true }));
  add("nature", "folk", "Colonists", [...folk.map((f) => f.p), ...YARD_ITEMS.people], { sub: "Walking the pavements, and in the yard" });
  add("nature", "dee", "Dee", [dee], { sub: "Robot vacuum" });
  // buildings added in the editor, and stand-ins for buildings that were replaced
  LAY.added.forEach((en) => { const g = ADDED.get(en.id); if (g) add("homes", "add:" + en.id, BUILD[en.kind][0], [g], { bkey: "add:" + en.id, added: en, sub: "Added in the editor" }); });
  ASSETS.forEach((a) => { if (!a.bkey) return; startOf(a); const r = REPL.get(a.bkey); if (r) { a.objs = [r]; if (!owner.has(r)) owner.set(r, []); owner.get(r).push(a); } });
  // anything left over in the scene shows up as "not sorted yet", so nothing new goes missing from the catalogue
  const known = new Set([...ALWAYS_SHOWN, yard, ...owner.keys(), ...lanterns.map((x) => x.l), ...[...ORIG.values()].flatMap((B) => B.movers)]);
  scene.children.forEach((o, i) => { if (known.has(o) || o.isLight || o.material === PICK_ONLY || o.isLineSegments) return; add("other", "other:" + i, o.userData.asset || o.name || (o.isPoints ? "Points" : o.isMesh ? "Mesh" : "Group"), [o], { sub: "Not in the catalogue" }); });
}
