import type { Examples } from "../../gallery/examples";
import { CellButton } from "./CellButton";
import { IconTile } from "./IconTile";

export default {
  "A name": <CellButton title="Drill" onClick={() => {}}><IconTile icon="inventory_2" size="small" /><span>Drill</span></CellButton>,
  "A number": <CellButton title="Show its tasks" onClick={() => {}}>3</CellButton>,
  "Plain, for a phone": <CellButton kind="plain" title="Change Status of Drill" onClick={() => {}}>Lent</CellButton>,
} satisfies Examples;
