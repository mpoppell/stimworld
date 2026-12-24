import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { ThingFields } from "./ThingFields";

export default { Normal: <ThingFields thing={things[1]} />, "A plant": <ThingFields thing={things[2]} /> } satisfies Examples;
