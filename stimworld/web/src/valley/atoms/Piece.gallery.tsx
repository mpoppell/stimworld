import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { person } from "../molecules/person";
import { BRIDGE_KINDS } from "../organisms/bridges";
import { PAL } from "./palette";
import { Piece } from "./Piece";

export default {
  Person: <Stand><Piece make={() => person(PAL.gold, 400)} /></Stand>,
  ...Object.fromEntries(Object.entries(BRIDGE_KINDS).map(([kind, [name, make]]) => [name, <Stand key={kind}><Piece make={() => make(220, 84)} /></Stand>])),
} satisfies Examples;
