import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { springModel } from "./spring";

export default {
  Spring: <Stand><Piece make={() => springModel()} /></Stand>,
} satisfies Examples;
