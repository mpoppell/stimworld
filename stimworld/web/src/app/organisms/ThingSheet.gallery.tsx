import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openThing } from "../state/sheet";
import { ThingSheet } from "./ThingSheet";

export default {
  Normal: <Button kind="tonal" onClick={() => openThing(things[1].id)}>Open it</Button>,
  "To look at (Assigned)": <ThingSheet thing={things[1]} readOnly />,
} satisfies Examples;
