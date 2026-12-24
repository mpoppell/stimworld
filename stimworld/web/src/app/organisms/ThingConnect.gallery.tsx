import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  Normal: <Button kind="tonal" onClick={() => openDialog("thing-connect", { thing: things[1] })}>Open it</Button>,
} satisfies Examples;
