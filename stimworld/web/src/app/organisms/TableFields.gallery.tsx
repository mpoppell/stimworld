import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default { "Press to open": <Button kind="outlined" onClick={() => openDialog("table-fields", {})}>Open it</Button> } satisfies Examples;
