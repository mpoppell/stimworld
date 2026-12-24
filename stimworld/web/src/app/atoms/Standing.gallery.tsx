import type { Examples } from "../../gallery/examples";
import { Standing } from "./Standing";

export default { Connected: <Standing kind="ok" />, Trouble: <Standing kind="bad" />, "Not on": <Standing kind="half" />, "Not set up": <Standing kind="off" /> } satisfies Examples;
