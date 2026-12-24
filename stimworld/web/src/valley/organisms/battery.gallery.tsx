import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { solarFarm } from "./battery";

export default {
  "Solar farm": <Stand><Piece make={() => solarFarm()} /></Stand>,
} satisfies Examples;
