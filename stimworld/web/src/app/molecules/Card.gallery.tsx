import type { Examples } from "../../gallery/examples";
import { Help } from "../atoms/Help";
import { Card } from "./Card";

export default {
  Folded: <Card id="example-folded" title="Pomodoro" summary="25 min focus, 5 min break" open={false} onToggle={() => {}}>{null}</Card>,
  Open: <Card id="example-open" title="Pomodoro" open onToggle={() => {}}><Help>How long each round is.</Help></Card>,
  "Always open": <Card id="example-always" title="Connections"><Help>What's connected.</Help></Card>,
} satisfies Examples;
