import type { Examples } from "../../gallery/examples";
import { SyncLabel } from "./SyncLabel";

export default { "As you edit": <SyncLabel text="Title" />, "When you press Sync": <SyncLabel text="Notes" app="Asana" /> } satisfies Examples;
