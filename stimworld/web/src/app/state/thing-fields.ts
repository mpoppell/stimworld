/* thing-fields (state)
   For: the details a place or thing can have, which ones suit each kind, and the ones pinned or hidden on this device.
   Remember: people add fields of their own, which come from the server. The rest are listed here. */
import { MAP_ROOMS } from "./floor-map";
import { saved } from "./saved";
import { changed } from "./store";
import { isPlace, register } from "./things";
import type { Dict } from "./types";

export type FieldDef = {
  key: string;
  name: string;
  /** "text" when left out. */
  type?: "number" | "date" | "url" | "longtext" | "select";
  choices?: readonly (readonly [value: string, text: string])[];
  rows?: number;
};
const field = (key: string, name: string, type?: FieldDef["type"], more: Partial<FieldDef> = {}): FieldDef => ({ key, name, type, ...more });
const pick = (choices: FieldDef["choices"] = [], none = "—") => ({ choices: [["", none] as const, ...choices] });

const FOR_THINGS = [
  field("width", "Width (cm)", "number"), field("depth", "Depth (cm)", "number"), field("height", "Height (cm)", "number"),
  field("supplier", "Supplier"), field("cost", "Cost ($)", "number"), field("purchase_date", "Bought", "date"), field("serial", "Serial number"),
  field("warranty_expiry", "Warranty until", "date"), field("link", "Link", "url"), field("entity_id", "Home Assistant entity"),
  field("map_room", "Room on the floor map", "select", pick(MAP_ROOMS, "Not on the map")),
];
const FOR_PLANTS = [
  field("botanical_name", "Botanical name"), field("placement", "Placement"), field("plant_type", "Type"), field("sun", "Sun"),
  field("plant_height", "Grows to (height)"), field("plant_width", "Grows to (width)"), field("spacing", "Spacing"), field("growth_speed", "Growth"),
  field("pruning", "Pruning"), field("fertiliser", "Fertiliser"), field("native", "Native to"), field("growth_habit", "Growth habit"),
  field("root_style", "Roots"), field("leaf_colour", "Leaf colour"), field("flower_colour", "Flower colour"), field("flower_type", "Flower type"),
  field("flower_season", "Flowers in"), field("berry_colour", "Berry colour"), field("berry_season", "Berries in"), field("tolerances", "Tolerates"),
];
const LONG = [
  field("estimated_cost", "Estimated cost ($)", "number"), field("size_notes", "Measurements", "longtext", { rows: 3 }),
  field("care_guide", "Care guide", "longtext", { rows: 8 }),
];
export const NOTES = field("notes", "Notes", "longtext", { rows: 4 });
const BUILT_IN = [...FOR_THINGS, ...FOR_PLANTS, ...LONG];
const PLANT_ONLY = [...FOR_PLANTS.map((f) => f.key), "care_guide"];

/** The fields someone added themselves. */
const own = (): FieldDef[] => register().fields.map((f) => (
  field(f.key, f.label, f.type === "text" ? undefined : f.type, f.type === "select" ? pick((f.choices ?? []).map((c: string) => [c, c])) : { rows: 3 })));
/** Every field there is, apart from the notes. */
export const allFields = (): FieldDef[] => [...BUILT_IN, ...own()];

/** The fields for one of this kind: what suits it, anything already filled in, and your own. */
export function fieldsFor(kind: string, details: Dict<unknown>): FieldDef[] {
  const suits = (key: string) => (kind === "plant" ? [...PLANT_ONLY, "cost", "purchase_date", "supplier"].includes(key)
    : isPlace(kind) ? ["size_notes", "entity_id", "map_room"].includes(key)
    : !["map_room", "size_notes", ...PLANT_ONLY].includes(key));
  return [...BUILT_IN.filter((f) => isFilled(details, f) || suits(f.key)), ...own()];
}
export const isFilled = (details: Dict<unknown>, f: FieldDef) => details[f.key] !== undefined && details[f.key] !== null && details[f.key] !== "";

/* ----- pinned to the top, or hidden, on this device ----- */
type Prefs = { pinned: string[]; hidden: string[] };
const SAVED_AS = "sw-thing-fields";
let prefs: Prefs | undefined;

export function fieldPrefs(): Prefs {
  if (!prefs) {
    try { prefs = { pinned: [], hidden: [], ...JSON.parse(saved.get(SAVED_AS, "{}")) as Partial<Prefs> }; } catch { prefs = { pinned: [], hidden: [] }; }
  }
  return prefs;
}
function keep(next: Prefs): void { prefs = next; saved.set(SAVED_AS, JSON.stringify(next)); changed(); }
const without = (list: string[], key: string) => list.filter((k) => k !== key);
const flip = (list: string[], key: string) => (list.includes(key) ? without(list, key) : [...list, key]);

export function pinField(key: string): void { const p = fieldPrefs(); keep({ pinned: flip(p.pinned, key), hidden: without(p.hidden, key) }); }
export function hideField(key: string): void { const p = fieldPrefs(); keep({ pinned: without(p.pinned, key), hidden: flip(p.hidden, key) }); }
export function movePinned(key: string, by: -1 | 1): void {
  const pinned = [...fieldPrefs().pinned], from = pinned.indexOf(key), to = from + by;
  if (from < 0 || to < 0 || to >= pinned.length) return;
  [pinned[from], pinned[to]] = [pinned[to], pinned[from]];
  keep({ ...fieldPrefs(), pinned });
}
