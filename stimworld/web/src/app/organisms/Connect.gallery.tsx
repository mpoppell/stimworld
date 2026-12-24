import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  "A task": <Button kind="tonal" onClick={() => openDialog("connect", { from: { kind: "task", id: 1, title: "Paint the fence" } })}>Open it</Button>,
  "A meeting": <Button kind="tonal" onClick={() => openDialog("connect", { from: { kind: "meeting", id: 1, title: "Tea with Sam" } })}>Open it</Button>,
} satisfies Examples;
