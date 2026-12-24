import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { NightBar } from "./NightBar";

export default { "Last night": <NightBar night={health.sleep.nights[0]} /> } satisfies Examples;
