import type { Examples } from "../../gallery/examples";
import { asanaPreview } from "../../gallery/asana";
import { Card } from "../molecules/Card";
import { AsanaChoices } from "./AsanaChoices";

export default { Normal: <Card id="example-choices" title="Asana"><AsanaChoices preview={asanaPreview} /></Card> } satisfies Examples;
