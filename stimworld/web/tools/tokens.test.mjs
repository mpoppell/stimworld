// The shared sizes in styles/tokens.css (AGENTS.md rule 5b): every name the app may use is there, scaled by text size or spacing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const value = (name) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1];

const TYPE = { "label-sm": [11, 16], "body-sm": [12, 16], "label-md": [13, 18], "title-sm": [15, 20], "body-md": [14, 20], "body-lg": [16, 24], "title-lg": [22, 28],
  "headline-sm": [24, 32], "headline-md": [28, 36], "headline-lg": [32, 40], "display-sm": [36, 44], "display-md": [57, 64], "display-lg": [72, 80] };
const SPACE = [2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 40, 48, 64];
const ICONS = [14, 16, 18, 20, 24, 32, 36];
const LAYERS = { raised: 1, sticky: 10, rail: 20, sheet: 30, menu: 40, dialog: 50, toast: 60 };

test("text size and spacing start at 1", () => {
  assert.equal(value("--sw-text"), "1");
  assert.equal(value("--sw-space"), "1");
});

test("each text style is its size and line, times the text size", () => {
  for (const [name, [size, line]] of Object.entries(TYPE)) {
    const v = value(`--type-${name}`);
    assert.ok(v, `--type-${name} is missing`);
    assert.match(v, new RegExp(`calc\\(${size}px \\* var\\(--sw-text\\)\\)/calc\\(${line}px \\* var\\(--sw-text\\)\\)`), name);
    assert.match(value(`--type-${name}-size`) ?? "", new RegExp(`calc\\(${size}px \\* var\\(--sw-text\\)\\)`), `${name}-size`);
  }
});

test("line heights on their own follow the text size", () => {
  for (const n of [16, 18, 20, 24, 28, 32, 36, 40, 44, 64, 80]) assert.equal(value(`--line-${n}`), `calc(${n}px * var(--sw-text))`);
});

test("row heights follow the spacing, but never below a finger", () => {
  for (const n of [44, 48, 56, 64]) assert.equal(value(`--row-${n}`), `max(var(--touch), calc(${n}px * var(--sw-space)))`);
});

test("each space is its pixels, times the spacing", () => {
  for (const n of SPACE) assert.equal(value(`--sp-${n}`), `calc(${n}px * var(--sw-space))`);
});

test("icons follow the text size; layers and speeds are named", () => {
  for (const px of ICONS) assert.equal(value(`--icon-${px}`), `calc(${px}px * var(--sw-text))`);
  for (const [name, z] of Object.entries(LAYERS)) assert.equal(value(`--layer-${name}`), String(z));
  assert.equal(value("--touch"), "40px");
  assert.equal(value("--dur-short"), "120ms");
  assert.equal(value("--dur-medium"), "200ms");
});
