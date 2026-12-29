import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./api";

afterEach(() => { vi.unstubAllGlobals(); });

test("a call written with a leading slash still goes to Stimworld, not to Home Assistant", async () => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  await api("POST", "/api/blocks/3/start");
  expect(fetch.mock.calls[0][0]).toBe("api/blocks/3/start");  // relative: inside Home Assistant the page lives under its ingress path
});

test("no screen writes a server address with a leading slash", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
  const bad = files(join(__dirname, "..")).flatMap((p) => readFileSync(p, "utf8").split("\n").map((line, n) => [p, n + 1, line] as const))
    .filter(([, , line]) => /[`"']\/api\//.test(line) && !/^\s*(\/\/|\/?\*)/.test(line))  // any address written as "/api/...", outside notes
    .map(([p, n]) => `${p}:${n}`);
  expect(bad).toEqual([]);
});
