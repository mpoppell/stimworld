import type { Examples } from "../../gallery/examples";
import { AsanaTaskRow } from "./AsanaTaskRow";

const task = { gid: "1", name: "Approve the copy", link: "https://example.com", assignee: "Sam", status: "In review", project: "Launch", notes: [{ name: "Notes", text: "Nearly there." }] };

export default {
  Normal: <ul><AsanaTaskRow icon="hourglass_top" task={task} /></ul>,
  Done: <ul><AsanaTaskRow icon="hourglass_top" task={{ ...task, completed: true }} /></ul>,
} satisfies Examples;
