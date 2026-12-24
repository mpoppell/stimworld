/* Prop (tool)
   For: anything you can place in Build, such as <Prop kind="bench" position={[0, 0, 0]} />.
   Remember: how each is built, its price and its size are in propKinds. */
import { Piece, type PieceProps } from "../../atoms/Piece";
import { PROP_MODELS } from "./propKinds";

export function Prop({ kind, ...place }: Omit<PieceProps, "make"> & { kind: string }) {
  return <Piece make={PROP_MODELS[kind]} {...place} />;
}
