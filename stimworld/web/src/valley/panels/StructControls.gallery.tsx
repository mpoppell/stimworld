import type { Examples } from "../../gallery/examples";
import { cleared, ruin } from "../../gallery/places";
import { StructControls } from "./StructControls";

export default {
  Standing: <div><StructControls place={ruin} /></div>,
  Cleared: <div><StructControls place={cleared} /></div>,
} satisfies Examples;
