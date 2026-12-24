import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  Normal: <Button kind="tonal" onClick={() => openDialog("meeting", { id: 1 })}>Open it</Button>,
} satisfies Examples;
