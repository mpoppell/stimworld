import type { Examples } from "../../gallery/examples";
import { Count } from "./Count";

export default { Normal: <Count n={3} label="3 open tasks" />, "Something's overdue": <Count n={12} label="12 open tasks" alert /> } satisfies Examples;
