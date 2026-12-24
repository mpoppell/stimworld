import type { Examples } from "../../gallery/examples";
import { Toast } from "./Toast";

/** The gallery's box keeps a floating part inside it. */
const boxed = (toast: React.ReactElement) => <div className="stand" style={{ transform: "scale(1)", width: 420, height: 90 }}>{toast}</div>;

export default {
  Message: boxed(<Toast shown text="Added to Home tasks" />),
  "With Undo": boxed(<Toast shown text="Completed" button="Undo" />),
  Error: boxed(<Toast shown error text="That stream is archived" button="Try again" />),
  Hidden: boxed(<Toast shown={false} text="Completed" />),
} satisfies Examples;
