import { Stand } from "../../../gallery/Stand";
import type { Examples } from "../../../gallery/examples";
import { Piece } from "../../atoms/Piece";
import { houseGlass } from "./glass";
import { buildHouse } from "./model";

const cutOpen = (floor: number) => buildHouse(14, true, { glass: houseGlass }).floors[floor];

export default {
  "From outside": <Stand><Piece make={() => buildHouse(14, false, { glass: houseGlass }).root} /></Stand>,
  "Cut open, downstairs": <Stand><Piece make={() => cutOpen(0)} /></Stand>,
  "Cut open, upstairs": <Stand><Piece make={() => cutOpen(1)} /></Stand>,
} satisfies Examples;
