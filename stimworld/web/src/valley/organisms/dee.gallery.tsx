import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { dee } from "./dee";

export default {
  Dee: <Stand><Piece make={() => dee.clone()} /></Stand>,
} satisfies Examples;
