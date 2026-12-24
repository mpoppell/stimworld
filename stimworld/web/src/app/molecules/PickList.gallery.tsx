import type { Examples } from "../../gallery/examples";
import { PickList } from "./PickList";

const onPick = () => {};
const picks = [
  { key: 1, icon: "radio_button_unchecked", text: "Paint the fence", note: "House", onPick },
  { key: 2, icon: "add", text: "New task “Paint”", fresh: true, onPick },
];

export default {
  Normal: <PickList picks={picks} />,
  Roomy: <PickList picks={picks} roomy />,
  Empty: <PickList picks={[]} empty="Nothing matches." />,
} satisfies Examples;
