import type { Examples } from "../../gallery/examples";
import { SavedRow } from "./SavedRow";

const nothing = () => {};
const row = (name: string, note: string, on = false) => <SavedRow name={name} note={note} on={on} onUse={nothing} onRename={nothing} onDelete={nothing} />;
export default { "In use, and not": <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{row("Warranties", "Table", true)}{row("Garden", "Tree")}</ul> } satisfies Examples;
