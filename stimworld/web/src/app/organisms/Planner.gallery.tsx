import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { todayIso } from "../state/dates";
import { openDialog } from "../state/dialogs";

export default {
  Today: <Button kind="tonal" onClick={() => openDialog("planner", { day: todayIso() })}>Open it</Button>,
  "With a task picked": <Button kind="tonal" onClick={() => openDialog("planner", { day: todayIso(), pick: 1 })}>Open it</Button>,
} satisfies Examples;
