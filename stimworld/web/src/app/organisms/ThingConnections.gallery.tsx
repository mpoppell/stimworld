import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { ThingConnections } from "./ThingConnections";

export default { Normal: <ThingConnections thing={things[1]} /> } satisfies Examples;
