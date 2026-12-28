import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { beacon, focusRing } from "./beacon";

export default {
  "Finished, by importance": <Stand><>{["low", "normal", "high", "critical"].map((k, n) => <Piece key={k} make={() => beacon("done", k)} position={[n * 50 - 75, 0, 0]} />)}</></Stand>,
  "Slipped": <Stand><Piece make={() => beacon("slipped")} /></Stand>,
  "Focus here": <Stand><Piece make={() => focusRing()} /></Stand>,
} satisfies Examples;
