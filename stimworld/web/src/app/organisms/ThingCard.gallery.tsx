import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { ThingCard } from "./ThingCard";

export default { "A drill": <ThingCard thing={things[1]} /> } satisfies Examples;
