// Every icon the screens name is in app/static/icons.js; one that isn't draws an empty button.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = new URL("../src", import.meta.url).pathname;
const have = new Set([...readFileSync(new URL("../../app/static/icons.js", import.meta.url), "utf8").matchAll(/^"([a-z_0-9]+)":/gm)].map(([, n]) => n));

test("every icon named in the screens exists", () => {
  const missing = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name) || /\.test\./.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name), text = readFileSync(path, "utf8");
    const named = [...text.matchAll(/\bicon=\{?["']([a-z_0-9]+)["']|\bicon:\s*["']([a-z_0-9]+)["']|<Icon\b[^>]*?\bname=\{?["']([a-z_0-9]+)["']/g)]
      .map((m) => m[1] ?? m[2] ?? m[3]);
    for (const name of named) if (!have.has(name)) missing.push(`${path.slice(root.length + 1)}: ${name}`);
  }
  assert.deepEqual([...new Set(missing)], []);
});
