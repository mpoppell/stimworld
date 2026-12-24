import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { stationModel } from "./station";

export default {
  Station: <Stand><Piece make={() => stationModel()} turn={Math.PI} /></Stand>,
} satisfies Examples;
