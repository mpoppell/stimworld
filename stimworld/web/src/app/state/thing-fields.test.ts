import { beforeEach, expect, test } from "vitest";
import { setState } from "./store";
import { fieldPrefs, fieldsFor, hideField, movePinned, pinField } from "./thing-fields";
import type { State } from "./types";

const keys = (kind: string, details = {}) => fieldsFor(kind, details).map((f) => f.key);
beforeEach(() => {
  setState({ now: "2026-12-24T00:00:00Z", items: [], register: { things: [], ties: [], fields: [{ key: "x_colour", label: "Colour", type: "select", choices: ["Red"] }] } } as unknown as State);
});

test("each kind is offered the details that suit it, and your own", () => {
  expect(keys("room")).toEqual(["entity_id", "map_room", "size_notes", "x_colour"]);
  expect(keys("plant")).toContain("botanical_name");
  expect(keys("thing")).toContain("serial");
  expect(keys("thing")).not.toContain("care_guide");
});
test("a detail that's filled in always shows", () => {
  expect(keys("room", { cost: 20 })).toContain("cost");
  expect(keys("room", { cost: "" })).not.toContain("cost");
});
test("your own choices can be left empty", () => {
  expect(fieldsFor("thing", {}).at(-1)!.choices).toEqual([["", "—"], ["Red", "Red"]]);
});
test("pinning and hiding undo each other, and pinned ones can be moved", () => {
  pinField("cost"); pinField("serial"); movePinned("serial", -1); movePinned("serial", -1);
  expect(fieldPrefs()).toEqual({ pinned: ["serial", "cost"], hidden: [] });
  hideField("cost");
  expect(fieldPrefs()).toEqual({ pinned: ["serial"], hidden: ["cost"] });
  hideField("cost"); pinField("serial");
  expect(fieldPrefs()).toEqual({ pinned: [], hidden: [] });
});
