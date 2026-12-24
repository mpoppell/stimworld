/* paints (atom)
   For: the short lists of colours that suit walls, flowers, roofs, shirts and so on.
   Remember: they're made from the palette's names. */
import { hash } from "../world/random";
import type { Model } from "../world/types";
import { box } from "./mesh";
import { PAL } from "./palette";

export const CROWNS = [[PAL.emerald, PAL.moss, PAL.shoot], [PAL.teal, PAL.emerald, PAL.leaf], [PAL.moss, PAL.leaf, PAL.shoot]];
export const AUTUMN = [PAL.gold, PAL.p3, PAL.p1];
// Overgrown concrete: grey and weathered, streaked by years of rain, ivy pouring down the walls and ferns at the foot.
export const CONCRETE = [PAL.slate, PAL.slate, PAL.battleshipGrey, PAL.charcoal], IVY = [PAL.camoGreen, PAL.teal, PAL.teal, PAL.charcoalGrey, PAL.teal]; // ivy: the darkest greens, greyed, so ruins read as dark blocks
export const BLOOM = [PAL.raspberry, PAL.offWhite, PAL.plum, PAL.lightKhaki, PAL.cranberry, PAL.pale, PAL.berry]; // cool reds, whites, mauve-purples, pale yellows

/* trees: lush and bright where claimed; wild green (a little duller) everywhere nature took back; the odd dead tree in town */
export const DRY = [[PAL.emerald, PAL.emerald, PAL.dullGreen], [PAL.teal, PAL.emerald, PAL.dullGreen]];
export const WILD = [[PAL.teal, PAL.emerald, PAL.dullGreen], [PAL.teal, PAL.teal, PAL.emerald], [PAL.emerald, PAL.emerald, PAL.dullGreen]];

export const WOOD = [PAL.dullOrange, PAL.sepia, PAL.ochre], DARKWOOD = PAL.milkChocolate, GLASS = PAL.glass; // timber T1-T4: #76593b, #975c3a, #cf8a51, #caa25a
/** A log cabin: a timber deck, plank walls, a mossy gable roof with a solar panel, and a round lit window. */
// cheerful paint for doors and shutters, and flowers for the window boxes
export const PAINTS = [PAL.p1, PAL.p2, PAL.p3, PAL.p4], FLOWERS = [PAL.rose, PAL.gold, PAL.offWhite, PAL.raspberry, PAL.plum];
export const DARKW = [PAL.chestnut, PAL.milkChocolate, PAL.wineRed], deckOf = (g: Model, w: number, BW: number, y: number) => { for (let x = -w / 2; x < w / 2; x += 8) g.add(box(7.8, 5, BW, DARKW[Math.floor(hash(x, 3) * 2)], x + 4, y, 0, { wood: true, jitter: 0.06 })); }; // planks laid flush across
export const SHIRTS = [PAL.terra, PAL.teal, PAL.gold, PAL.magenta, PAL.water2, PAL.plum, PAL.cyan];
