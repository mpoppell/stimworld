import { Stand } from "../../../gallery/Stand";
import type { Examples } from "../../../gallery/examples";
import { Piece } from "../../atoms/Piece";
import type { RuinSpot } from "../../world/types";
import { RUIN_TYPES } from "./kinds";
import { ruin } from "./ruin";

const SIZES: Record<string, [w: number, d: number, floors: number]> = { cottage: [80, 70, 1], shop: [130, 80, 1], townhouse: [90, 80, 2], apartments: [110, 90, 3], tower: [110, 90, 5] };
function show(type: (typeof RUIN_TYPES)[number], reclaimed: boolean) {
  const [w, d, floors] = SIZES[type.id], spot: RuinSpot = { x: 0, z: 0, w, d, r: 0, floors, face: [0, 1], label: type.name, type, model: true };
  const { root, wild, kept } = ruin(spot, 2); wild.visible = !reclaimed; kept.visible = reclaimed;
  return root;
}

export default Object.fromEntries(RUIN_TYPES.filter((type) => type.id in SIZES).flatMap((type) => [false, true].map((reclaimed) => (
  [`${type.name}${reclaimed ? ", reclaimed" : ""}`, <Stand key={type.id}><Piece make={() => show(type, reclaimed)} /></Stand>]
)))) satisfies Examples;
