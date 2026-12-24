/* Home (organism)
   For: any of the colony's homes, such as <Home kind="cabin" position={[620, 0, 800]} />.
   Remember: how each kind is built is in the homes folder. Add a new kind to kinds.ts there. */
import { Piece, type PieceProps } from "../atoms/Piece";
import { BUILD } from "./homes/kinds";

export type HomeProps = Omit<PieceProps, "make"> & {
  kind: string;
  /** Changes the little differences between two homes of one kind. */
  seed?: number;
  size?: number;
};

export function Home({ kind, seed = 1, size = 1, ...place }: HomeProps) {
  return <Piece make={() => BUILD[kind][1](size, seed)} {...place} />;
}
