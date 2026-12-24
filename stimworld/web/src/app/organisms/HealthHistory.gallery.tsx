import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { HealthHistory } from "./HealthHistory";

export default { "Three days": <HealthHistory days={health.history} />, Empty: <HealthHistory days={[]} /> } satisfies Examples;
