import type { Examples } from "../../gallery/examples";
import { asanaPreview } from "../../gallery/asana";
import { RuleValues } from "./RuleValues";

export default { Normal: <RuleValues rule={asanaPreview.config.rules[1]} values={asanaPreview.fields[1].values} onChange={() => {}} /> } satisfies Examples;
