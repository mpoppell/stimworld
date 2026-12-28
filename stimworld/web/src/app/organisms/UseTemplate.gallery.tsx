import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { setState } from "../state/store";
import type { State } from "../state/types";
import { Button } from "../atoms/Button";
import { openDialog } from "../state/dialogs";

setState({ ...sample, templates: [{ id: "t1", name: "Bali trip", root: { key: "a", title: "Bali trip", offset: 0, children: [
  { key: "b", title: "Book the cat sitter", offset: -14, children: [] },
  { key: "c", title: "Pack", offset: -1, children: [{ key: "d", title: "Find the hiking shoes", offset: null, children: [] }] }] } }] } as unknown as State);
export default {
  "Press to open, with a trip": <Button kind="outlined" onClick={() => openDialog("use-template", { id: "t1" })}>Open it</Button>,
} satisfies Examples;
