import type { Examples } from "../../gallery/examples";
import { ChipGroup } from "./ChipGroup";

export default {
  Normal: <ChipGroup title="Working days" choices={["Mon", "Tue", "Sat"].map((text) => ({ value: text, text }))} chosen={["Mon", "Tue"]} onPick={() => {}} />,
} satisfies Examples;
