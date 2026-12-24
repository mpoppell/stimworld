import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openTask } from "../state/sheet";

export default {
  Normal: <Button kind="tonal" onClick={() => openTask(tasks[0].id)}>Open it</Button>,
} satisfies Examples;
