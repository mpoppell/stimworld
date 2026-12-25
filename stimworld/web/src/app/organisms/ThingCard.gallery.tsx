import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { ThingCard } from "./ThingCard";

export default { "A drill": <ThingCard thing={things[1]} />, "To look at (Assigned)": <ThingCard thing={things[1]} readOnly /> } satisfies Examples;
