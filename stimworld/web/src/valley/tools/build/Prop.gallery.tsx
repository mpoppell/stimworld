import { Stand } from "../../../gallery/Stand";
import type { Examples } from "../../../gallery/examples";
import { Prop } from "./Prop";
import { PROPS } from "./propKinds";

export default Object.fromEntries(Object.entries(PROPS).map(([kind, [name]]) => [name, <Stand key={kind}><Prop kind={kind} /></Stand>])) satisfies Examples;
