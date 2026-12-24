import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { AsanaNote } from "./AsanaNote";

export default {
  Normal: <AsanaNote item={tasks[0]} note={{ name: "Notes / Next Steps", text: "Two coats, then leave it to dry." }} />,
  Empty: <AsanaNote item={tasks[0]} note={{ name: "Notes / Next Steps", text: "" }} />,
} satisfies Examples;
