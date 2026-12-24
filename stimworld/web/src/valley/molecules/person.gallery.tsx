import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { PAL } from "../atoms/palette";
import { person } from "./person";

export default {
  Colonist: <Stand><Piece make={() => person(PAL.gold, 400)} /></Stand>,
} satisfies Examples;
