import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Group } from "three";
import { Piece } from "../atoms/Piece";
import { drawClinic } from "./clinic";

const at = (tier: number) => { const g = new Group(); drawClinic(g, tier); return g; };

export default {
  "Field tent": <Stand><Piece make={() => at(1)} /></Stand>,
  "Timber clinic": <Stand><Piece make={() => at(2)} /></Stand>,
  "Small hospital": <Stand><Piece make={() => at(3)} /></Stand>,
} satisfies Examples;
