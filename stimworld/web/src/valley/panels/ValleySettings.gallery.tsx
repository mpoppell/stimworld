import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { ValleySettings } from "./ValleySettings";

export default {
  "Press to open": <Screen tall={360}><ValleySettings onLook={() => {}} onEdit={() => {}} /></Screen>,
} satisfies Examples;
