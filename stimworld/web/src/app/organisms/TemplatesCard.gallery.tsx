import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { setState, ui } from "../state/store";
import type { State } from "../state/types";
import { TemplatesCard } from "./TemplatesCard";

setState({ ...sample, templates: [{ id: "t1", name: "Bali trip", root: { key: "a", title: "Bali trip", offset: 0, children: [
  { key: "b", title: "Book the cat sitter", offset: -14, children: [] },
  { key: "c", title: "Pack", offset: -1, children: [{ key: "d", title: "Find the hiking shoes", offset: null, children: [] }] }] } }] } as unknown as State);
ui.openCards.add("templates");
export default {
  "One template, open": <TemplatesCard />,
} satisfies Examples;
