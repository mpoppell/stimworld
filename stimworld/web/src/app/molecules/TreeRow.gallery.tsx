import type { Examples } from "../../gallery/examples";
import { Count } from "../atoms/Count";
import { Tag } from "../atoms/Tag";
import { TreeRow } from "./TreeRow";

const nothing = () => {};
export default {
  "A tree": (
    <ul role="tree" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      <TreeRow name="Home" kind="Home" icon="home" tone="primary" depth={0} open onOpen={nothing} onToggle={nothing} end={<Count n={3} label="3 open tasks" />} inside={[
        <TreeRow key="1" name="Kitchen" kind="Room" icon="meeting_room" tone="secondary" depth={1} open onOpen={nothing} onToggle={nothing}>Painted in spring.</TreeRow>,
        <TreeRow key="2" name="Fern" kind="Plant" icon="potted_plant" tone="tertiary" note="Nephrolepis exaltata" quiet depth={1} open={false} onOpen={nothing} onToggle={nothing} end={<Tag>Wish list</Tag>} />,
      ]} />
    </ul>
  ),
} satisfies Examples;
