import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { Screen } from "../../gallery/Screen";
import { TriageCard } from "./TriageCard";

const item = { ...sample.items[0], inbox: "2026-12-27T09:00:00", description: "From Priya: the renewal is due next month.", due: "2027-01-08" };

export default {
  "A new task": <TriageCard item={item} place="1 of 3" onDecide={() => undefined} />,
  "On a phone": <Screen><TriageCard item={item} place="2 of 3" onDecide={() => undefined} /></Screen>,
} satisfies Examples;
