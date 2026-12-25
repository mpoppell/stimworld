import { beforeEach, expect, test, vi } from "vitest";
import { openEnd } from "./dialogs";
import { route } from "./route";
import { ui } from "./store";

const at = (hash: string) => { (globalThis as any).location = { hash }; route(); };

beforeEach(() => { vi.stubGlobal("window", { scrollTo: () => undefined }); });

test("a medicine's address opens Health with its sheet", () => {
  at("#/health/medicine/3");
  expect([ui.view, ui.medicine]).toEqual(["health", 3]);
  at("#/health");
  expect(ui.medicine).toBeNull();
});

test("opening a medicine from a connection goes to its sheet in Health", () => {
  (globalThis as any).location = { hash: "#/today" };
  openEnd({ kind: "medicine", id: 7 });
  expect(location.hash).toBe("#/health/medicine/7");
});
