/* kinds (organism)
   For: the kinds of ruin, and how each one is recognised.
   Remember: the editor groups ruins by these. */
import type { RuinType } from "../../world/types";

/* The abandoned buildings come in a few types. Every one of a type is built the same way (ruin(), below); they differ
   only by variant: footprint size, and whether the roof has fallen in. Reclaimed, one-storey types become timber
   rebuilds and taller ones vertical forests. */
export const RUIN_TYPES: RuinType[] = [
  { id: "farm", name: "Farmstead", test: (R) => !!R.farm, note: "A farmhouse, barn and silo with fields gone to seed. Reclaimed: a red barn, a mended roof, hay bales and fences." },
  { id: "cottage", name: "Cottage", test: (R) => R.floors === 1 && R.w < 100, note: "A small single-storey house. Reclaimed: a timber rebuild with a garden roof." },
  { id: "shop", name: "Shopfront", test: (R) => R.floors === 1, note: "A wide single-storey shop or workshop on the street. Reclaimed: a timber rebuild with a garden roof." },
  { id: "townhouse", name: "Townhouse", test: (R) => R.floors === 2, note: "Two storeys. Reclaimed: a small vertical forest, balconies with planters." },
  { id: "apartments", name: "Apartment block", test: (R) => R.floors === 3, note: "Three storeys. Reclaimed: a vertical forest." },
  { id: "tower", name: "Tower block", test: () => true, note: "Four storeys or more, near the middle of town. Reclaimed: a tall vertical forest." },
];
