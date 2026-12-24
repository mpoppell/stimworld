import type { Examples } from "../../gallery/examples";
import { asanaPreview } from "../../gallery/asana";
import { SliceCount } from "./SliceCount";

export default { Normal: <SliceCount preview={asanaPreview} />, Short: <SliceCount preview={asanaPreview} short /> } satisfies Examples;
