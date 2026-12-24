import type { Examples } from "../../gallery/examples";
import { Swatch } from "./Swatch";

/** The browser's own black, since a component's example doesn't choose colours. */
export default { Normal: <Swatch label="House colour" colour="" onPick={() => {}} /> } satisfies Examples;
