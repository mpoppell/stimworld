import type { Examples } from "../../gallery/examples";
import { Hint } from "./Hint";

export default {
  Plain: <Hint>Nothing completed yet.</Hint>,
  Drop: <Hint kind="drop">Drag a task here to complete it.</Hint>,
  "In a column": <Hint kind="drop" size="card">Nothing open.</Hint>,
  "In a day": <Hint kind="drop" size="small">For this week, not a set day</Hint>,
} satisfies Examples;
