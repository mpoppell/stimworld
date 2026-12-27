import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { Screen } from "../../gallery/Screen";
import { ui } from "../state/store";
import { SelectionBar } from "./SelectionBar";

ui.picked = sample.items.slice(0, 3).map((i) => i.id);  // made-up picks, for the examples

export default {
  "Everything account": <div style={{ position: "relative", height: 120, transform: "scale(1)" }}><SelectionBar everything /></div>,
  "Assigned account": <div style={{ position: "relative", height: 120, transform: "scale(1)" }}><SelectionBar everything={false} /></div>,
  "On a phone": <Screen><SelectionBar everything /></Screen>,
} satisfies Examples;
