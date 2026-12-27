import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { onChange, setState, ui } from "./store";
import { currentTab, discardTab, keepDraft, newTab, openTab, saveTab, tabDirty, tabs } from "./tabs";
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

test("a draft is kept on this device, so a reload keeps it", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  openTab("table");
  taskTable.setLook({ group: "col:importance" });
  keepDraft();
  Object.assign(ui, { tab: undefined, tabDrafts: undefined, tabBase: {}, taskTable: undefined });  // as after a reload
  openTab("table");
  expect([taskTable.look().group, tabDirty("table")]).toEqual(["col:importance", true]);
  discardTab();
  keepDraft();
  expect(JSON.parse(kept.get("sw-tab-drafts") ?? "{}")).toEqual({});
});

test("a redraw while a tab is being shown keeps its draft", () => {
  const off = onChange(keepDraft);  // as the app does: every change keeps the draft
  openTab("table");
  taskTable.setLook({ group: "col:importance" });
  openTab("board");
  openTab("table");
  off();
  expect(taskTable.look().group).toBe("col:importance");
});

test("the colour choice is saved with a calendar view", async () => {
  openTab("calendar");
  ui.monthColour = "context";
  expect(tabDirty("calendar")).toBe(true);
  await saveTab();
  expect(sent[0][2].setup.colour).toBe("context");
  ui.monthColour = "stream";
  openTab("board");
  expect(ui.monthColour).toBe("stream");
});
