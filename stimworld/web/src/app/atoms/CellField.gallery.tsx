import type { Examples } from "../../gallery/examples";
import { CellField } from "./CellField";

export default {
  Words: <CellField label="Supplier of Drill" value="Hardware shop" onDone={() => {}} />,
  "A number": <CellField label="Cost of Drill" type="number" value="120" onDone={() => {}} />,
} satisfies Examples;
