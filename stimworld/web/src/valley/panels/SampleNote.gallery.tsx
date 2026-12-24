import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { SampleNote } from "./SampleNote";

export default {
  Normal: <Screen tall={70}><SampleNote /></Screen>,
} satisfies Examples;
