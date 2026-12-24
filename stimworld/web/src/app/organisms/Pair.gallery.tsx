import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  Normal: <Button kind="tonal" onClick={() => openDialog("pair", { item: tasks[0], other: tasks[1] })}>Open it</Button>,
} satisfies Examples;
