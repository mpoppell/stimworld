import type { Examples } from "../../gallery/examples";
import { PlanCard } from "./PlanCard";

const card = { id: 1, title: "Paint the fence", note: "High, Due Friday", estimate: { m: 45, from: "set here" }, picked: false, onPick: () => {}, onEstimate: () => {} };

export default {
  Normal: <PlanCard {...card} />,
  "Picked, with a guess": <PlanCard {...card} estimate={{ m: 30, from: "a guess", guess: true }} picked />,
} satisfies Examples;
