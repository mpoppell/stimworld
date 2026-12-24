import { Stand } from "../../../gallery/Stand";
import type { Examples } from "../../../gallery/examples";
import { Piece } from "../../atoms/Piece";
import { buildHeap } from "./heap";

const holding = (supplies: number) => { const { root, chunks, COST } = buildHeap(0, 0, 0); chunks.forEach((c) => { c.g.visible = supplies >= COST(c.from); }); return root; };

export default {
  "100 supplies": <Stand><Piece make={() => holding(100)} /></Stand>,
  "500 supplies": <Stand><Piece make={() => holding(500)} /></Stand>,
  Full: <Stand><Piece make={() => holding(Infinity)} /></Stand>,
} satisfies Examples;
