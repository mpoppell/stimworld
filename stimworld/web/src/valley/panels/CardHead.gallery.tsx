import type { Examples } from "../../gallery/examples";
import { CardHead } from "./CardHead";

export default {
  "With a line": <div><CardHead kind="Abandoned, overgrown" title="Old depot">Abandoned and overgrown.</CardHead></div>,
  Without: <div><CardHead kind="Work district" title="Write the test plan" /></div>,
} satisfies Examples;
