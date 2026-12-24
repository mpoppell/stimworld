import type { Examples } from "../../gallery/examples";
import { Ends } from "./Ends";

const nothing = () => {};

export default {
  Normal: <Ends onChange={nothing} entries={[{ id: 1, kind: "where", label: "Where", other: { kind: "thing", id: 1, title: "Kitchen" } },
    { id: 2, kind: "leads_to", label: "Led to by", other: { kind: "task", id: 2, title: "Order the paint", sub: "Due Friday" } }]} />,
  Empty: <Ends onChange={nothing} entries={[]} />,
} satisfies Examples;
