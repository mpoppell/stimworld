import type { Examples } from "../../gallery/examples";
import { things } from "../../gallery/sample";
import { ThingCell } from "./ThingCell";

const places: [string, string][] = [["1", "Kitchen"]];
const cell = (key: string, label: string, type: "text" | "number" | "choice" = "text") => <ThingCell thing={things[1]} column={{ key, label, type }} places={places} />;
export default {
  "A row": <table><tbody><tr>{cell("name", "Name")}{cell("where", "In")}{cell("status", "Status", "choice")}{cell("supplier", "Supplier")}{cell("cost", "Cost ($)", "number")}</tr></tbody></table>,
} satisfies Examples;
