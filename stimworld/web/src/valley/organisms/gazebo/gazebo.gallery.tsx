import { Stand } from "../../../gallery/Stand";
import type { Examples } from "../../../gallery/examples";
import { Group } from "three";
import { Piece } from "../../atoms/Piece";
import { gazeboKit } from "./kit";
import { buildPavilion } from "./pavilion";
import { buildPergola } from "./pergola";

export default {
  "Log pergola": <Stand><Piece make={() => { const g = new Group(); buildPergola(gazeboKit(g)); return g; }} /></Stand>,
  "Timber gazebo": <Stand><Piece make={() => { const g = new Group(); buildPavilion(gazeboKit(g), 2); return g; }} /></Stand>,
  "Garden pavilion": <Stand><Piece make={() => { const g = new Group(); buildPavilion(gazeboKit(g), 3); return g; }} /></Stand>,
} satisfies Examples;
