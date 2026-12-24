import type { Examples } from "../../gallery/examples";
import { Tick } from "./Tick";

export default {
  Open: <Tick label="Complete Buy paint" />,
  Done: <Tick label="Restore Buy paint" done />,
  Narrow: <Tick label="Complete Buy paint" size="narrow" />,
  Large: <Tick label="Complete Buy paint" size="large" />,
} satisfies Examples;
