import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { openThing } from "../state/sheet";

export default {
  Normal: <Button kind="tonal" onClick={() => openThing(things[1].id)}>Open it</Button>,
} satisfies Examples;
