import type { Examples } from "../../gallery/examples";
import { ColumnHead } from "./ColumnHead";

const nothing = () => {};
export default {
  Headings: (
    <table><thead><tr>
      <ColumnHead id="name" label="Name" sorted={1} onMenu={nothing} />
      <ColumnHead id="kind" label="Kind" filtered onMenu={nothing} onDropped={nothing} />
      <ColumnHead id="cost" label="Cost ($)" onMenu={nothing} onDropped={nothing} />
    </tr></thead></table>
  ),
} satisfies Examples;
