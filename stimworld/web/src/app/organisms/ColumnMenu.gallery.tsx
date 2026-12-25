import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import type { Column } from "../state/table";
import { blueprintTable } from "../state/blueprint-table";
import { ColumnMenu } from "./ColumnMenu";

function Try({ column }: { column: Column }) {
  const [at, setAt] = useState<DOMRect | null>(null);
  return <><Button kind="outlined" onClick={(e) => setAt(e.currentTarget.getBoundingClientRect())}>{column.label}</Button>{at && <ColumnMenu table={blueprintTable} column={column} at={at} onClose={() => setAt(null)} />}</>;
}
export default {
  "A number": <Try column={{ key: "cost", label: "Cost ($)", builtIn: "Cost ($)", type: "number" }} />,
  "Your own field": <Try column={{ key: "x_state", label: "Condition", type: "choice", own: true, fieldType: "select", choices: ["Good", "Worn"] }} />,
} satisfies Examples;
