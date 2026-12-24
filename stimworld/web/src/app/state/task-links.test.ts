import { expect, test } from "vitest";
import { type AsanaTask, asanaLine, linkGroups } from "./task-links";
import type { Item, Link } from "./types";

const link = (kind: string) => ({ link: 1, kind, other: 2, title: "Other", status: "open" }) as Link;
const theirs = { gid: "9", name: "Approve it", link: "", assignee: "Priya", status: "In review" } as AsanaTask;

test("connections are in groups, with other people's Asana tasks beside your own", () => {
  const groups = linkGroups({ connections: [link("linked"), link("depends_on")], source_depends_on: [theirs, { ...theirs, here: 3 }] } as unknown as Item);
  expect(groups.map((g) => [g.name, g.links.length, g.theirs.length])).toEqual([["Depends on", 1, 1], ["Linked", 1, 0]]);
});
test("someone else's task says who has it and where it's at", () => {
  expect(asanaLine(theirs)).toBe("Priya, In review");
  expect(asanaLine({ ...theirs, assignee: null, status: null })).toBe("Not assigned");
  expect(asanaLine({ ...theirs, completed: true })).toBe("Done, by Priya");
  expect(asanaLine({ ...theirs, unavailable: true })).toBe("Not shared with you in Asana, or deleted");
});
