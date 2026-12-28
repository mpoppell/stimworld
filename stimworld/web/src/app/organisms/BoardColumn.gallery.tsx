import type { Examples } from "../../gallery/examples";
import { sample } from "../../gallery/sample";
import { BoardColumn } from "./BoardColumn";

const open = sample.items.filter((i) => i.status === "open");
export default {
  "In progress": <BoardColumn column={{ key: "in_progress", title: "In progress", zone: "status:in_progress", tasks: open.slice(0, 3) }} />,
  "Empty": <BoardColumn column={{ key: "waiting", title: "Waiting", zone: "status:waiting", tasks: [] }} />,
} satisfies Examples;
