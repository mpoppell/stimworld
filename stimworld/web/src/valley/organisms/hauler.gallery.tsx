import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { hauler } from "./hauler";

export default {
  Hauler: <Stand><Piece make={() => hauler()} /></Stand>,
} satisfies Examples;
