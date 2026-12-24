/* furniture (organism)
   For: where you've moved the furniture and devices to, and saving that.
   Remember: it's kept in this browser and in Stimworld. */
import { getStore, LIVE } from "../../world/live";
import type { Model } from "../../world/types";
import { DEVICES } from "./plan";

// where you've moved things to, kept in this browser
const HOUSE_KEY = "landfall-house-pos" + (LIVE ? "-live" : "");
let furnitureMoves: Record<string, any> = {}; // furniture edits by piece id: { dx, dz (metres), sx, sz (scale), rot (degrees) }
const houseLayout = () => { const devices: Record<string, unknown> = {}; DEVICES.forEach((d) => { devices[d.id] = { at: [d.at[0], d.at[1]], room: d.room, removed: !!d.removed, rot: d.rot || 0, sx: d.sx || 1, sz: d.sz || 1 }; }); return { v: 2, savedAt: Date.now(), devices, furniture: furnitureMoves }; };
function applyHouseLayout(o: any) { if (!o) return; const devs = o.v === 2 ? o.devices || {} : o; // version 1 was just the devices
  const plant = devs["light.plant_light_2"] || devs["light.plant_light_1"]; if (plant && !devs["light.plant_lights"]) devs["light.plant_lights"] = plant; // the three plant lights are one group now
  const tv = Object.keys(devs).find((id) => /^media_player\.fire_tv_\d/.test(id)); if (tv && !devs["media_player.study_fire_tv"]) devs["media_player.study_fire_tv"] = devs[tv]; // it was named after its network address
  DEVICES.forEach((d) => { const v = devs[d.id]; if (!v || !v.at) return; d.at[0] = v.at[0]; d.at[1] = v.at[1]; if (v.room) d.room = v.room; d.removed = !!v.removed; d.rot = v.rot || 0; d.sx = v.sx || 1; d.sz = v.sz || 1; d.guess = false; });
  furnitureMoves = o.v === 2 ? { ...(o.furniture || {}) } : {}; }
export function loadFurniture() {
  try { applyHouseLayout(JSON.parse(localStorage.getItem(HOUSE_KEY) || "null")); } catch (e) {}
  // the artifact's storage: newer wins; your earlier moves are uploaded the first time
  (async () => { try { const db = await getStore(); if (!db) return;
    const snap = await db.doc("layout/house").get(), local = (() => { try { return JSON.parse(localStorage.getItem(HOUSE_KEY) || "null"); } catch (e: any) { return null; } })();
    if (snap.exists) { const remote = snap.data(); if (!local || (remote.savedAt || 0) > (local.savedAt || 0)) { applyHouseLayout(JSON.parse(JSON.stringify(remote))); try { localStorage.setItem(HOUSE_KEY, JSON.stringify(remote)); } catch (e) {} } else if ((local.savedAt || 1) !== (remote.savedAt || 0)) db.doc("layout/house").set(local.v === 2 ? local : houseLayout()).catch(() => {}); }
    else if (!(snap.metadata && snap.metadata.fromCache) && local) db.doc("layout/house").set(local.v === 2 ? local : houseLayout()).catch(() => {}); } catch (e) {} })();
}
export function placePiece(outer: Model) { const P = outer.userData.piece, e = furnitureMoves[P.id] || {}; outer.position.x = P.base[0] + (e.dx || 0) * P.S; outer.position.z = P.base[1] + (e.dz || 0) * P.S; outer.rotation.y = ((e.rot || 0) * Math.PI) / 180; outer.scale.set(e.sx || 1, 1, e.sz || 1); }
