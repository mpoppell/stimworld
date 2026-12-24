import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default { Normal: <Button kind="tonal" onClick={() => openDialog("outlook-options", {})}>Open it</Button> } satisfies Examples;
