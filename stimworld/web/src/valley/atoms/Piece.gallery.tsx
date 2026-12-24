import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { box } from "./mesh";
import { PAL } from "./palette";
import { Piece } from "./Piece";

export default {
  Box: <Stand><Piece make={() => box(20, 20, 20, PAL.gold, 0, 10, 0)} /></Stand>,
  "Turned a little": <Stand><Piece make={() => box(20, 20, 20, PAL.gold, 0, 10, 0, { wood: true })} turn={0.5} /></Stand>,
} satisfies Examples;
