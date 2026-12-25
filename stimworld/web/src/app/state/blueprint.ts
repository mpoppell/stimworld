/* blueprint (state)
   For: how the Blueprint is being looked at: as a tree, a table or the floor map, what's searched for, and what's opened in the tree.
   Remember: this browser keeps the mode. The rest lasts until the page is loaded again. */
import { full } from "./access";
import { saved } from "./saved";
import { changed, ui } from "./store";
import { kindOf, register, thingById, thingKids } from "./things";
import type { Dict, Thing } from "./types";

export type BlueprintMode = "tree" | "table" | "map";

/** Tree, table or map. An Assigned account only looks, so it always gets the tree. */
export function blueprintMode(): BlueprintMode { return full() ? (ui.bpMode ??= saved.get("sw-bp-mode", "tree")) : "tree"; }
export function setBlueprintMode(mode: BlueprintMode): void {
  ui.bpMode = mode;
  saved.set("sw-bp-mode", mode);
  changed();
}
export function searchBlueprint(text: string): void { ui.bpFilter = text; changed(); }
export function showWishList(show: boolean): void { ui.bpWish = show; changed(); }

/* ----- the tree ----- */
const opened = (): Dict<boolean> => (ui.bpOpen ??= {});
export const isOpened = (id: number) => Boolean(opened()[id]);
export function setOpened(id: number, open: boolean): void { opened()[id] = open; changed(); }

/** It, and each place it's in, up to the top. */
function upFrom(thing: Thing | undefined): Thing[] {
  const all: Thing[] = [];
  for (let t = thing; t && all.length < 20; t = thingById(t.parent_id)) all.push(t);
  return all;
}
/** With a search, the numbers of what it finds and the places those are in. Otherwise null. */
export function searchedTree(): Set<number> | null {
  const q = String(ui.bpFilter ?? "").trim().toLowerCase();
  if (!q) return null;
  const { things } = register();
  const found = things.filter((t) => [t.name, t.details?.botanical_name, t.details?.supplier, t.details?.notes].some((v) => v && String(v).toLowerCase().includes(q)));
  return new Set(found.flatMap((t) => upFrom(t).map((up) => up.id)));
}
/** What to show straight inside it. */
export function treeKids(id: number | null, found: Set<number> | null): Thing[] {
  return thingKids(id).filter((t) => (found ? found.has(t.id) : ui.bpWish || t.status !== "wishlist"));
}

/** Go to the Blueprint's tree, opened down to this thing. */
export function revealThing(id: number): void {
  ui.bpFilter = "";
  for (const t of upFrom(thingById(id))) opened()[t.id] = true;
  setBlueprintMode("tree");
  if (ui.view !== "blueprint") location.hash = "#/blueprint";
}

const LOOKS: Dict<"primary" | "secondary" | "tertiary"> = { home: "primary", floor: "primary", outside: "primary", room: "secondary", zone: "secondary", plant: "tertiary" };
/** The icon of its kind, and the colour the tree gives it. */
export const thingIcon = (t: Thing) => ({ icon: kindOf(t).icon, tone: LOOKS[t.kind] });
