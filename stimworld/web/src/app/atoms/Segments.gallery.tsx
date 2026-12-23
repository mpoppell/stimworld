import type { Examples } from "../../gallery/examples";
import { Segments } from "./Segments";

const choices = [{ value: "home", text: "Home", icon: "home" }, { value: "work", text: "Work", icon: "work" }];
const shared = { label: "Show tasks for", choices, value: "work", onPick: () => {} };
export default {
  Normal: <Segments {...shared} />, Small: <Segments {...shared} size="small" />, Wide: <Segments {...shared} size="wide" />,
} satisfies Examples;
