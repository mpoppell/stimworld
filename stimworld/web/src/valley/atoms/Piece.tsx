/* Piece (atom)
   For: putting any model in the valley as a React component, from the function that builds it.
   Remember: it's built once. To change what it is, give it a new key. */
import { useState } from "react";
import type { Model } from "../world/types";

export type PieceProps = {
  make: () => Model;
  position?: [number, number, number];
  /** How far it's turned, in radians, seen from above. */
  turn?: number;
  /** Notes for the code that looks at the scene, such as which plot a home is on. */
  data?: Record<string, unknown>;
};

export function Piece({ make, position = [0, 0, 0], turn = 0, data }: PieceProps) {
  const [model] = useState(() => {
    const made = make(); Object.assign(made.userData, data);
    made.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return made;
  });
  return <primitive object={model} position={position} rotation={[0, turn, 0]} />;
}
