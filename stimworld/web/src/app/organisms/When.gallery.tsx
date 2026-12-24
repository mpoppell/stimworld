import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  Normal: <Button kind="tonal" onClick={() => openDialog("when", { item: tasks[0] })}>Open it</Button>,
  Planned: <Button kind="tonal" onClick={() => openDialog("when", { item: { ...tasks[0], planned_day: "2026-12-24" } })}>Open it</Button>,
} satisfies Examples;
