import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

export default {
  "Nothing connected": <Button kind="tonal" onClick={() => openDialog("event", { event: sample.agenda.events[1] })}>Open it</Button>,
  "One that repeats": <Button kind="tonal" onClick={() => openDialog("event", { event: { ...sample.agenda.events[1], series_meeting: 1 } })}>Open it</Button>,
} satisfies Examples;
