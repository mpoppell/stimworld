import type { Examples } from "../../gallery/examples";
import { BlockAsk } from "./BlockAsk";

export default {
  "Its time has come": <BlockAsk kind="ask" title="Write the spec" onAnswer={() => undefined} />,
  "Finished early": <BlockAsk kind="offer" title="Hang the gate" at="13:00" onAnswer={() => undefined} />,
} satisfies Examples;
