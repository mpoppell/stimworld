import { Stand } from "../../gallery/Stand";
import type { Examples } from "../../gallery/examples";
import { BUILD, SITE_KINDS } from "./homes/kinds";
import { Home } from "./Home";

export default Object.fromEntries(SITE_KINDS.map((kind) => [BUILD[kind][0], <Stand key={kind}><Home kind={kind} /></Stand>])) satisfies Examples;
