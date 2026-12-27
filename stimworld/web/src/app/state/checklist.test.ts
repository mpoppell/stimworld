import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { addStep, checklistText, removeStep, tickStep } from "./checklist";
import { S, setState } from "./store";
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

test("the answer to an earlier change doesn't undo a later one still on its way", async () => {
  const answers: ((v: unknown) => void)[] = [];
  vi.stubGlobal("fetch", (_path: string, init?: RequestInit) => {
    const asked = JSON.parse(String(init?.body)).checklist;
    return new Promise((done) => answers.push(() => done({ ok: true, json: async () => ({ ...sample, items: [{ ...task, checklist: asked }] }) })));
  });
  setState({ ...sample, items: [{ ...task, checklist: steps }] } as unknown as State);
  const shown = () => S.items[0].checklist!.map((s) => [s.text, s.done]);
  const first = removeStep(S.items[0], "a");
  const second = tickStep(S.items[0], "b");
  expect(shown()).toEqual([["Chargers", true]]);
  answers[0](null); await first;
  expect(shown()).toEqual([["Chargers", true]]);  // the removal's answer, which hadn't the tick yet
  answers[1](null); await second;
  expect(shown()).toEqual([["Chargers", true]]);
});

test("each new step has its own id at once, so a tick before it's saved ticks only that step", async () => {
  setState({ ...sample, items: [{ ...task, checklist: [] }] } as unknown as State);
  void addStep(S.items[0], "Passport");
  void addStep(S.items[0], "Chargers");
  const [a, b] = S.items[0].checklist!;
  expect(a.id && b.id && a.id !== b.id).toBeTruthy();
  void tickStep(S.items[0], b.id);
  expect(S.items[0].checklist!.map((s) => s.done)).toEqual([false, true]);
});
