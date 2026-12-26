import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { setState, ui } from "./store";
import { currentTab, discardTab, newTab, openTab, saveTab, tabDirty, tabs } from "./tabs";
import { taskTable } from "./task-table";
import type { State } from "./types";

const VIEWS = [
  { id: "calendar", name: "Calendar", type: "calendar", source: "tasks", setup: { sub: "day" }, built_in: true },
  { id: "board", name: "Board", type: "board", source: "tasks", setup: {}, built_in: true },
  { id: "table", name: "Table", type: "table", source: "tasks", setup: {}, built_in: true },
  { id: "blueprint", name: "Blueprint", type: "tree", source: "things", setup: { mode: "tree" }, built_in: true },
];
let sent: [string, string, any][] = [];

beforeEach(() => {
  setState({ ...sample, views: VIEWS } as unknown as State);
  Object.assign(ui, { tab: undefined, tabDrafts: {}, tabBase: {}, taskTable: undefined, search: "" });
  sent = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    sent.push([init?.method ?? "GET", path, init?.body && JSON.parse(String(init.body))]);
    return { ok: true, json: async () => ({ ...sample, views: VIEWS, view: { ...VIEWS[2], id: "v9", name: "List", type: "list", built_in: false } }) };
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

test("drafts survive switching", () => {
  openTab("table");
  taskTable.setLook({ group: "col:importance" });
  expect(tabDirty("table")).toBe(true);
  openTab("board");
  expect(taskTable.look().group).toBe("col:streams");
  expect(tabDirty("board")).toBe(false);
  openTab("table");
  expect(taskTable.look().group).toBe("col:importance");
  expect(tabDirty("table")).toBe(true);
  expect(currentTab().id).toBe("table");
});

test("discarding puts the view back", () => {
  openTab("table");
  taskTable.setLook({ group: "col:due" });
  discardTab();
  expect([taskTable.look().group, tabDirty("table")]).toEqual(["col:streams", false]);
});

test("saving sends what's on screen", async () => {
  openTab("table");
  ui.search = "paint";
  await saveTab();
  const [method, path, body] = sent[0];
  expect([method, path, body.setup.search, body.setup.table.group]).toEqual(["PATCH", "api/views/table", "paint", "col:streams"]);
  expect(tabDirty("table")).toBe(false);
});

test("a new tab is made by its type", async () => {
  const made = await newTab("list");
  expect(sent[0]).toEqual(["POST", "api/views", { type: "list" }]);
  expect(made?.id).toBe("v9");
});

test("an unknown tab is the calendar", () => {
  openTab("zz");
  expect(currentTab().id).toBe("calendar");
});

test("an Assigned account has the calendar and the Blueprint", () => {
  setState({ ...sample, views: VIEWS, viewer: { level: "assigned", user_id: "em", name: "Em" } } as unknown as State);
  expect(tabs().map((t) => t.id)).toEqual(["calendar", "blueprint"]);
});
