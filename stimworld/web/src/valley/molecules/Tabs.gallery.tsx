import type { Examples } from "../../gallery/examples";
import { Tabs } from "./Tabs";

export default {
  "Two tabs": <Tabs label="Sidebar" tabs={[["tasks", "Tasks"], ["colony", "Colony"]]} value="tasks" onPick={() => {}} />,
} satisfies Examples;
