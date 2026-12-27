import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import type { TabView } from "../state/tabs";
import { TabBar } from "./TabBar";

const BUILT_IN: TabView[] = [
  { id: "calendar", name: "Calendar", type: "calendar", source: "tasks", setup: {}, built_in: true },
  { id: "board", name: "Board", type: "board", source: "tasks", setup: {}, built_in: true },
  { id: "table", name: "Table", type: "table", source: "tasks", setup: {}, built_in: true },
  { id: "blueprint", name: "Blueprint", type: "tree", source: "things", setup: {}, built_in: true },
];
const MADE: TabView[] = [...BUILT_IN, { id: "a1", name: "Due soon", type: "list", source: "tasks", setup: {}, built_in: false }, { id: "a2", name: "Garden map", type: "map", source: "things", setup: {}, built_in: false }];
const no = () => false;

export default {
  "Built-in tabs": <TabBar tabs={BUILT_IN} current="calendar" changed={no} canChange />,
  "With new tasks in the Inbox": <TabBar tabs={[...BUILT_IN, { id: "inbox", name: "Inbox", type: "inbox", source: "tasks", setup: {}, built_in: true }]} current="calendar" changed={no} canChange counts={{ inbox: 4 }} />,
  "A made tab, changed": <TabBar tabs={MADE} current="a1" changed={(id) => id === "a1"} canChange />,
  "Only to look at (Assigned)": <TabBar tabs={[BUILT_IN[0], BUILT_IN[3]]} current="blueprint" changed={no} canChange={false} />,
  "On a phone": <Screen><TabBar tabs={MADE} current="a2" changed={(id) => id === "a2"} canChange /></Screen>,
} satisfies Examples;
