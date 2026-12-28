import { beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import * as api from "./api";
import { setState } from "./store";
import { dayWords, removeTemplate, renameTemplate, saveAsTemplate, setOffset, templateRows, useTemplate, type Template } from "./templates";
import type { Item, State } from "./types";

const T: Template = { id: "t1", name: "Bali trip", root: { key: "a", title: "Bali trip", offset: 0, children: [
  { key: "b", title: "Book the cat sitter", offset: -14, children: [] },
  { key: "c", title: "Pack", offset: -1, children: [{ key: "d", title: "Find the hiking shoes", offset: null, children: [] }] }] } };

beforeEach(() => setState({ ...sample, templates: [T] } as unknown as State));

test("days are said around the start day", () => {
  expect([dayWords(0), dayWords(-14), dayWords(-1), dayWords(1), dayWords(3), dayWords(null)]).toEqual(
    ["On the day", "14 days before", "1 day before", "1 day after", "3 days after", "Not planned"]);
});

test("a template's tasks in order, each with its depth and, given a start, its day", () => {
  expect(templateRows(T, "2027-09-10").map((r) => [r.title, r.depth, r.day])).toEqual([
    ["Bali trip", 0, "2027-09-10"], ["Book the cat sitter", 1, "2027-08-27"], ["Pack", 1, "2027-09-09"], ["Find the hiking shoes", 2, null]]);
  expect(templateRows(T, "").every((r) => r.day === null)).toBe(true);
});

test("saving, using, renaming, changing a day and deleting tell the server", async () => {
  const act = vi.spyOn(api, "act").mockResolvedValue({ item: { id: 77 } });
  await saveAsTemplate({ id: 5, title: "Bali trip" } as Item);
  expect(await useTemplate("t1", "2027-09-10")).toBe(77);
  await renameTemplate(T, "Holiday");
  await setOffset(T, "b", "-21");
  await setOffset(T, "d", "");
  await removeTemplate(T);
  expect(act.mock.calls.map((c) => [c[0], c[1], c[2]])).toEqual([
    ["POST", "api/templates", { from: 5 }],
    ["POST", "api/templates/t1/use", { start: "2027-09-10" }],
    ["PATCH", "api/templates/t1", { name: "Holiday" }],
    ["PATCH", "api/templates/t1", { offsets: { b: -21 } }],
    ["PATCH", "api/templates/t1", { offsets: { d: null } }],
    ["DELETE", "api/templates/t1", undefined],
  ]);
});
