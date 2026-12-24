import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { TOAST } from "../world/toast";
import { ValleyToast } from "./ValleyToast";

Object.assign(TOAST, { on: true, text: "Finished: Paint the fence", undo: () => {} }); // set here, so it stays
export default {
  "With Undo": <Screen tall={170}><ValleyToast /></Screen>,
} satisfies Examples;
