import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { ToGet } from "./ToGet";

const list = [{ connection: 1, ticked: true, other: { kind: "thing", id: 1, title: "Primer" } }, { connection: 2, ticked: false, other: { kind: "thing", id: 2, title: "Brushes", sub: "Wish list" } }];

export default {
  Normal: <ToGet item={{ ...tasks[0], to_get: list }} />,
  "All got": <ToGet item={{ ...tasks[0], to_get: list.slice(0, 1), all_got: true }} />,
} satisfies Examples;
