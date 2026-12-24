import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { bakedModel } from "../atoms/merge";
import { Piece } from "../atoms/Piece";
import { hash } from "../world/random";
import { bush, deadTree, tree } from "./tree";

/** A number that grows this kind of tree. Maples turn gold and rust above 0.72. */
const kindOf = (kind: number, turning = false) => { let k = 0; while (Math.floor(hash(k, 7) * 4) !== kind || (kind === 2 && hash(k, 8) > 0.72 !== turning)) k += 1; return k; };
const grown = (draw: () => void) => <Stand><Piece make={() => bakedModel(draw)} /></Stand>;

export default {
  Oak: grown(() => tree(0, 0, 1, kindOf(0))),
  Birch: grown(() => tree(0, 0, 1, kindOf(1))),
  Maple: grown(() => tree(0, 0, 1, kindOf(2))),
  "Maple, turning": grown(() => tree(0, 0, 1, kindOf(2, true))),
  Elm: grown(() => tree(0, 0, 1, kindOf(3))),
  Bush: grown(() => bush(0, 0, 1, 3)),
  "Dead tree": grown(() => deadTree(0, 0, 1, 5)),
} satisfies Examples;
