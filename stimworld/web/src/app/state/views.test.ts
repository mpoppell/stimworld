import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { setState, ui } from "./store";
import { taskTable } from "./task-table";
import { taskViews } from "./task-views";
import type { State } from "./types";

const view = { id: "a1", name: "Due soon", setup: { as: "table", search: "tile",
  table: { order: [], hidden: ["from"], sort: { key: "due", dir: 1 }, group: "col:planned", filters: { importance: { op: "any", values: ["High"] } }, labels: {} } } };
let sent: [string, string, unknown][] = [];

beforeEach(() => {
  setState({ ...sample, task_views: [view] } as State);
  Object.assign(ui, { search: "", streamsAs: "list", taskViewId: null, taskTable: undefined });
  sent = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    sent.push([init?.method ?? "GET", path, init?.body && JSON.parse(String(init.body))]);
    return { ok: true, json: async () => ({ ...sample, task_views: [view], view: { ...view, id: "b2" } }) };
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

test("using a view shows the table as it was saved, filters and all", () => {
  taskViews.show(taskViews.list()[0]);
  expect([ui.streamsAs, ui.search, taskViews.current()?.name]).toEqual(["table", "tile", "Due soon"]);
  expect(taskTable.look()).toMatchObject({ group: "col:planned", hidden: ["from"], filters: { importance: { values: ["High"] } } });
  expect(taskViews.changed(view)).toBe(false);
  taskTable.setLook({ group: "none" });
  expect(taskViews.changed(view)).toBe(true);
});

test("saving keeps what's on screen now, and becomes the view you're in", async () => {
  ui.streamsAs = "table";
  ui.search = "paint";
  await taskViews.save("Painting");
  const [method, path, body] = sent[0] as [string, string, { name: string; setup: { as: string; search: string; table: { group: string } } }];
  expect([method, path, body.name, body.setup.as, body.setup.search, body.setup.table.group]).toEqual(["POST", "api/task-views", "Painting", "table", "paint", "col:streams"]);
  expect(ui.taskViewId).toBe("b2");
});

test("updating and leaving", async () => {
  taskViews.show(view);
  await taskViews.update(view);
  expect(sent[0].slice(0, 2)).toEqual(["PATCH", "api/task-views/a1"]);
  taskViews.leave();
  expect(taskViews.current()).toBeUndefined();
});
