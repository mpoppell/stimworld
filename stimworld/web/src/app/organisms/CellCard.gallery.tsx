import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  "A field with choices": <Button kind="tonal" onClick={() => openDialog("cell-card", { thing: things[1].id, column: "status" })}>Change its status</Button>,
  "A field you type": <Button kind="tonal" onClick={() => openDialog("cell-card", { thing: things[1].id, column: "cost" })}>Change its cost</Button>,
} satisfies Examples;
