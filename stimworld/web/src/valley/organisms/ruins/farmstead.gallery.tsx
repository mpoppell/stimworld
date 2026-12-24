import { Stand } from "../../../gallery/Stand";
import type { Examples } from "../../../gallery/examples";
import { Piece } from "../../atoms/Piece";
import { farmBuildings } from "./farmstead";

function farm(reclaimed: boolean) {
  const { root, wild, kept } = farmBuildings(4);
  wild.visible = !reclaimed; kept.visible = reclaimed;
  return root;
}

export default {
  Farm: <Stand><Piece make={() => farm(false)} /></Stand>,
  "Farm, reclaimed": <Stand><Piece make={() => farm(true)} /></Stand>,
} satisfies Examples;
