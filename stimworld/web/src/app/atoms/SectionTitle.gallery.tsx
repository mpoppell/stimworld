import type { Examples } from "../../gallery/examples";
import { IconButton } from "./IconButton";
import { SectionTitle } from "./SectionTitle";

export default {
  Normal: <SectionTitle>Coming up this week</SectionTitle>,
  "With a + beside it": <SectionTitle action={<IconButton icon="add" label="Add to Focus" size={28} iconSize={18} />}>Focus</SectionTitle>,
} satisfies Examples;
