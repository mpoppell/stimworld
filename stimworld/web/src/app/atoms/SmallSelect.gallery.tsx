import type { Examples } from "../../gallery/examples";
import { SmallSelect } from "./SmallSelect";

export default { Normal: <SmallSelect label="Doing shows as" value="waiting" options={[["", "Nothing"], ["waiting", "Waiting"]]} onPick={() => {}} /> } satisfies Examples;
