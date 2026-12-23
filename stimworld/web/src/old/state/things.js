import { S } from "../../app/state/store";


/* ================= Blueprint: the home's places and things, as a tree ================= */

const THING_KINDS = {
  home: ["Home", "home"], floor: ["Floor", "layers"], room: ["Room", "meeting_room"], zone: ["Zone", "crop_free"],
  outside: ["Outside", "park"], place: ["Other place", "location_on"], person: ["Person", "person"],
  thing: ["Thing", "inventory_2"], plant: ["Plant", "potted_plant"], group: ["Group", "category"],
};
const THING_STATUS = { owned: "Owned", wishlist: "Wish list", sell: "To sell", lent: "Lent", gone: "Gone" };
const TIE_KINDS = { connects_via: ["Connects via", "Connected to it"], member_of: ["In group", "In this group"], lent_to: ["Lent to", "Has borrowed"] };
const DETAIL_LABELS = [
  ["width", "Width (cm)", "number"], ["depth", "Depth (cm)", "number"], ["height", "Height (cm)", "number"],
  ["supplier", "Supplier"], ["cost", "Cost ($)", "number"], ["purchase_date", "Bought", "date"], ["serial", "Serial number"],
  ["warranty_expiry", "Warranty until", "date"], ["link", "Link", "url"], ["entity_id", "Home Assistant entity"], ["map_room", "Room on the floor map"],
  ["botanical_name", "Botanical name"], ["placement", "Placement"], ["plant_type", "Type"], ["sun", "Sun"],
  ["plant_height", "Grows to (height)"], ["plant_width", "Grows to (width)"], ["spacing", "Spacing"], ["growth_speed", "Growth"],
  ["pruning", "Pruning"], ["fertiliser", "Fertiliser"], ["native", "Native to"], ["growth_habit", "Growth habit"], ["root_style", "Roots"],
  ["leaf_colour", "Leaf colour"], ["flower_colour", "Flower colour"], ["flower_type", "Flower type"], ["flower_season", "Flowers in"],
  ["berry_colour", "Berry colour"], ["berry_season", "Berries in"], ["tolerances", "Tolerates"], ["estimated_cost", "Estimated cost ($)", "number"],
  ["size_notes", "Measurements"], ["care_guide", "Care guide"], ["notes", "Notes"],
];
const PLANT_KEYS = ["botanical_name", "placement", "plant_type", "sun", "plant_height", "plant_width", "spacing", "pruning", "fertiliser", "growth_speed",
  "native", "growth_habit", "root_style", "leaf_colour", "flower_colour", "flower_type", "flower_season", "berry_colour", "berry_season", "tolerances", "care_guide"];

function reg() { return (S && S.register) || { things: [], ties: [] }; }
function thingById(id) { return reg().things.find((t) => t.id === id); }
function thingKids(id) {
  const order = (t) => (["home", "floor", "outside", "room", "zone", "place", "person"].includes(t.kind) ? 0 : 1);
  return reg().things.filter((t) => (t.parent_id || null) === (id || null) && t.id !== id)
    .sort((a, b) => order(a) - order(b) || a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}
function thingPath(id) {
  const names = [];
  for (let t = thingById(id), n = 0; t && n < 20; t = thingById(t.parent_id), n++) names.unshift(t.name);
  return names;
}
function thingBelow(id) {  /* every place or thing inside it, at any depth */
  const out = new Set();
  const walk = (pid) => { for (const k of thingKids(pid)) if (!out.has(k.id)) { out.add(k.id); walk(k.id); } };
  walk(id);
  return out;
}
function tasksAt(id, deep) {
  const ids = deep ? new Set([id, ...thingBelow(id)]) : new Set([id]);
  for (const tie of reg().ties) if (tie.kind === "member_of" && tie.to_id === id) ids.add(tie.from_id);  // a group's members
  return S.items.filter((i) => i.thing_id && ids.has(i.thing_id));
}
function whereLabel(item) {
  const path = item.thing_id ? thingPath(item.thing_id) : [];
  return path.length ? path.slice(-2).join(" › ") : "";
}
/* every place and thing, in tree order, for a picker: [id, "  indented name"] */
function thingOptions(skip) {
  const out = [];
  const walk = (pid, depth) => {
    for (const t of thingKids(pid)) {
      if (skip && (t.id === skip)) continue;
      out.push([String(t.id), `${"\u2003".repeat(depth)}${t.name}${t.status !== "owned" ? ` (${THING_STATUS[t.status]})` : ""}`]);
      walk(t.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export { DETAIL_LABELS, PLANT_KEYS, THING_KINDS, THING_STATUS, TIE_KINDS, reg, tasksAt, thingBelow, thingById, thingKids, thingOptions, thingPath, whereLabel };
