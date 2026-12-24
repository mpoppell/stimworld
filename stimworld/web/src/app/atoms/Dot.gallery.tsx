import type { Examples } from "../../gallery/examples";
import { Dot } from "./Dot";

export default {
  "A stream": <Dot colour="var(--sw-focus)" size={12} />,
  Home: <Dot context="home" />,
  Work: <Dot context="work" />,
} satisfies Examples;
