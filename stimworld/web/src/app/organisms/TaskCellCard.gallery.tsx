import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  "Importance, chosen": <Button kind="tonal" onClick={() => openDialog("task-card", { task: tasks[0].id, column: "importance" })}>Change its importance</Button>,
  "Planned, typed": <Button kind="tonal" onClick={() => openDialog("task-card", { task: tasks[0].id, column: "planned" })}>Change when it's planned</Button>,
  "Move to a stream": <Button kind="tonal" onClick={() => openDialog("task-card", { task: tasks[0].id, column: "streams" })}>Move it</Button>,
} satisfies Examples;
