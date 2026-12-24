import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { Piece } from "../atoms/Piece";
import { BRIDGE_KINDS } from "./bridges";

export default Object.fromEntries(Object.entries(BRIDGE_KINDS).map(([kind, [name, make]]) => [name, <Stand key={kind}><Piece make={() => make(220, 84)} /></Stand>])) satisfies Examples;
