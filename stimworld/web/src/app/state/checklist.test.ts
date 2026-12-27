import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { addStep, checklistText, removeStep, tickStep } from "./checklist";
import { setState } from "./store";
import type { Item, State } from "./types";

const steps = [{ id: "a", text: "Passport", done: true }, { id: "b", text: "Chargers", done: false }];
const task = { ...sample.items[0], status: "open", checklist: steps } as Item;  // shown on screen too, so changes show at once
let sent: any[] = [];

beforeEach(() => {
  setState({ ...sample, items: [task] } as unknown as State);
  sent = [];
  vi.stubGlobal("fetch", async (_path: string, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    return { ok: true, json: async () => ({ ...sample, items: [task] }) };
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

test("how far along, in words", () => {
  expect(checklistText(task)).toBe("1 of 2");
  expect(checklistText({ ...task, checklist: [] })).toBe("");
});

test("ticking, adding and removing send the whole list, each after the last", async () => {
  await tickStep(task, "b");
  await addStep(task, "  Sunscreen ");
  await removeStep(task, "a");
  expect(sent.map((b) => b.checklist.map((s: any) => `${s.text}${s.done ? "✓" : ""}`))).toEqual([
    ["Passport✓", "Chargers✓"], ["Passport✓", "Chargers✓", "Sunscreen"], ["Chargers✓", "Sunscreen"],
  ]);
});
