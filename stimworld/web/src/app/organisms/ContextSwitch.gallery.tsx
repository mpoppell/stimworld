import type { Examples } from "../../gallery/examples";
import { ContextChip, ContextSwitch } from "./ContextSwitch";

export default { Normal: <ContextSwitch />, "On a phone": <ContextChip /> } satisfies Examples;
