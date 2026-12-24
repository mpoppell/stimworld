import { beforeEach, expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { tableColumns, tableGroups, tableRows, valueOf } from "./blueprint-table";
import { setState, ui } from "./store";
import type { State, Thing } from "./types";

const thing = (id: number, name: string, kind: string, parent_id: number | null, details = {}, status = "owned"): Thing =>
  ({ id, name, kind, parent_id, status, sort_order: id, details, airtable_id: null, updated_at: "" });
const things = [
  thing(1, "Unit 1", "home", null), thing(2, "Garage", "room", 1), thing(3, "Drill", "thing", 2, { cost: "99", purchase_date: "2026-01-02" }),
  thing(4, "Saw", "thing", 2, { cost: 250 }, "wishlist"), thing(5, "Fern", "plant", 2, { cost: "1200", botanical_name: "Asplenium" }),
];
const names = () => tableRows().map((t) => t.name);
const look = (more: object) => { ui.bpTable = { order: [], hidden: [], sort: { key: "name", dir: 1 }, group: "none", filters: {}, ...more }; };

beforeEach(() => {
  setState({ ...sample, register: { ...sample.register, things, ties: [], labels: { supplier: "Shop" }, fields: [{ key: "x_state", label: "Condition", type: "select", choices: ["Good", "Worn"] }] } } as State);
  Object.assign(ui, { bpFilter: "", bpWish: false });
  look({});
});

test("has the built-in columns, the ones with names of their own, and your own fields", () => {
  const columns = tableColumns();
  expect(columns[0]).toMatchObject({ key: "name", fixed: true });
  expect(columns.find((c) => c.key === "supplier")).toMatchObject({ label: "Shop", builtIn: "Supplier" });
  expect(columns.find((c) => c.key === "x_state")).toMatchObject({ label: "Condition", type: "choice", own: true, choices: ["Good", "Worn"] });
  look({ order: ["cost", "kind"] });
  expect(tableColumns().slice(0, 4).map((c) => c.key)).toEqual(["name", "cost", "kind", "where"]);
});

test("reads a thing's value for a column", () => {
  expect(["kind", "status", "where", "supplier"].map((key) => valueOf(things[2], key))).toEqual(["Thing", "Owned", "Unit 1 › Garage", ""]);
});

test("sorts numbers as numbers, with the empty ones last both ways", () => {
  look({ sort: { key: "cost", dir: 1 } });
  expect(names()).toEqual(["Drill", "Fern", "Garage", "Unit 1"]);
  look({ sort: { key: "cost", dir: -1 } });
  expect(names()).toEqual(["Fern", "Drill", "Garage", "Unit 1"]);
});

test("searches names and details, and leaves out the wish list until it's asked for", () => {
  ui.bpFilter = "asple";
  expect(names()).toEqual(["Fern"]);
  ui.bpFilter = "";
  expect(names()).not.toContain("Saw");
  look({ filters: { status: { op: "any", values: ["Wish list"] } } });
  expect(names()).toEqual(["Saw"]);
});

test("groups by the room something is in, or by a column", () => {
  look({ group: "room" });
  expect(tableGroups(tableRows()).map((g) => [g.name, g.things.length])).toEqual([["Unit 1 › Garage", 2], ["Unit 1", 1], ["Top level", 1]]);
  look({ group: "col:purchase_date" });
  expect(tableGroups(tableRows()).map((g) => g.name)).toEqual([expect.stringMatching(/Jan/), "No bought"]);
});
