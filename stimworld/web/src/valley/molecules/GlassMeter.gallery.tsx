import type { Examples } from "../../gallery/examples";
import { GlassMeter } from "./GlassMeter";

export default {
  Glasses: <GlassMeter water={{ today: 3, goal: 8, unit: "glasses", step: 1 }} onAdd={() => {}} />,
  Millilitres: <GlassMeter water={{ today: 2, goal: 20, unit: "x 100 ml", step: 2 }} onAdd={() => {}} />,
} satisfies Examples;
