import type { Examples } from "../../../gallery/examples";
import { OutlineLine } from "./OutlineLine";

const act = { onPick: () => {} };
export default {
  Type: <OutlineLine kind="type" id="homes" name="New homes" about="7 items, 1 needs work" chosen={false} open onOpen={() => {}} {...act} />,
  Item: <OutlineLine kind="item" id="clinic" name="Wellbeing clinic" about="Clinic" verdict="fix" chosen={false} {...act} />,
  Chosen: <OutlineLine kind="item" id="ship" name="The hauler" verdict="ok" chosen {...act} />,
} satisfies Examples;
