import type { Examples } from "../../gallery/examples";
import { Checkbox } from "./Checkbox";

export default { Off: <Checkbox label="Got milk" checked={false} onChange={() => {}} />, On: <Checkbox label="Got milk" checked onChange={() => {}} />,
  "Big, for a phone": <Checkbox label="Got milk" size="big" checked onChange={() => {}} /> } satisfies Examples;
