import { expect, test } from "vitest";
import type { Column } from "./blueprint-table";
import { cellChange, cellChoices, cellText, cellValue } from "./cells";
import type { Thing } from "./types";

const fern = { id: 5, name: "Fern", kind: "plant", status: "owned", parent_id: 2, details: { cost: 20, colour: "Green" } } as unknown as Thing;
const places: [string, string][] = [["2", "  Garage"], ["5", "Fern"]];
const col = (key: string, type = "text", choices?: string[]) => ({ key, label: key, type, choices }) as unknown as Column;

test("a place reads without the tree's indent, and can't be itself", () => {
  expect(cellText(fern, "where", places)).toBe("Garage");
  expect(cellChoices(fern, col("where"), places)?.map(([v]) => v)).toEqual(["", "2"]);
});

test("each kind of field saves the right change", () => {
  expect(cellChange("where", "")).toEqual({ parent_id: null });
  expect(cellChange("status", "lent")).toEqual({ status: "lent" });
  expect(cellChange("cost", "42")).toEqual({ details: { cost: "42" } });
});

test("a choice field keeps what's set now among its choices, and a typed one has none", () => {
  expect(cellChoices(fern, col("colour", "choice", ["Red"]), places)?.map(([v]) => v)).toEqual(["", "Red", "Green"]);
  expect(cellChoices(fern, col("cost", "number"), places)).toBeNull();
  expect(cellValue(fern, "cost")).toBe("20");
});
