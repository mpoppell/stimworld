import { S, ui } from "../state/store.js";
import { $, el } from "../atoms/dom.js";
import { toast } from "../atoms/toast.js";
import { render } from "../pages/render.js";
import { reg, thingById } from "../state/things.js";


/* ----- the floor map, inside the Blueprint: the Floor Map app's page, linked to places by room ----- */

const MAP_ROOMS = [["garage", "Garage"], ["wc", "WC"], ["laundry", "Laundry"], ["kitchen", "Kitchen"], ["lounge", "Lounge and meals"],
  ["bath", "Bathroom"], ["hall", "Landing"], ["cosy", "Cosy"], ["bedroom", "Bedroom"]];

/* The map lives outside the view, so it isn't reloaded every time Stimworld redraws. */
function showFloorMap(on) {
  const host = $("#fm-host");
  if (!host) return;
  if (on && !host.firstChild) {
    host.append(el("iframe", { id: "fm-frame", title: "Floor map", src: "/local/floor_map/index.html?embed=stimworld", loading: "lazy",
      allow: "fullscreen" }),
    el("p", { class: "fm-note" }, "The map comes from the Floor Map app. Pick a room on it to open that place here."));
  }
  host.hidden = !on;
  document.body.classList.toggle("fm-on", !!on);
}

/* the room on the map for a place or thing: its own, or the nearest place it's in that has one */
function mapRoomOf(id) {
  for (let t = thingById(id), n = 0; t && n < 20; t = thingById(t.parent_id), n++) {
    if (t.details && t.details.map_room) return t.details.map_room;
  }
  return null;
}
function pointMapAt(id) {
  const f = $("#fm-frame");
  if (!f || $("#fm-host").hidden) return;
  try { f.contentWindow.postMessage({ type: "floor-map:show-room", room: mapRoomOf(id) }, location.origin); } catch { /* not loaded yet */ }
}

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== "floor-map:room" || !S) return;
  if (!e.data.room) return;
  const t = reg().things.find((x) => x.details && x.details.map_room === e.data.room);
  if (t) { ui.openId = null; ui.openThingId = t.id; render(); }
  else toast(`No place is linked to ${e.data.name || "that room"} yet. Open a room here and set its Room on the floor map.`);
});

export { MAP_ROOMS, pointMapAt, showFloorMap };
