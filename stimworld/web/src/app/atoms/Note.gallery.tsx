import type { Examples } from "../../gallery/examples";
import { Note } from "./Note";

export default {
  Tip: <Note>Google shows this once, so copy it now.</Note>, Ok: <Note kind="ok">Connected as Sam.</Note>, Error: <Note kind="error">That address didn't answer.</Note>,
} satisfies Examples;
