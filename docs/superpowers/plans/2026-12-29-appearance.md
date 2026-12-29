# Appearance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shared sizes for the whole app (release 1), then text size and spacing settings (release 2), then your own colours (release 3), all saved per account.

**Architecture:** styles/tokens.css gains named text, spacing, icon, layer and speed values, multiplied by `--sw-text` and `--sw-space`; every component moves onto them and the rules check holds them there. The server keeps each account's appearance in kv; the screen sets the two multipliers and, in release 3, writes palettes built with @material/material-color-utilities.

**Tech Stack:** React 19.3 + CSS modules, Vite, node:test (rules check), vitest, FastAPI + SQLite, pytest, Playwright, compare.py.

**Spec:** docs/superpowers/specs/2026-12-29-appearance-design.md

## Global Constraints
- Text sizes: Smaller 0.9, Default 1, Larger 1.1, Largest 1.25. Spacing: Compact 0.75, Comfortable 1, Roomy 1.25.
- Text styles (size/line): label-sm 11/16, body-sm 12/16, body-md 14/20, body-lg 16/24, title-lg 22/28, headline-sm 24/32, headline-md 28/36, headline-lg 32/40, display-sm 36/44, display-md 57/64, display-lg 72/80. Odd sizes snap to the nearest; ties go larger.
- Spacing: --sp-2 4 6 8 10 12 14 16 20 24 32 40 48 64 (px × --sw-space). Values ≤ 3 px stay fixed.
- Icons: --icon-sm 16, --icon-md 20, --icon-lg 24, --icon-xl 32 (× --sw-text).
- Layers: --layer-raised 1, --layer-sticky 10, --layer-rail 20, --layer-sheet 30, --layer-menu 40, --layer-dialog 50, --layer-toast 60.
- Speeds: --dur-short 120ms, --dur-medium 200ms. Screen widths allowed: max-width 599px / 839px, min-width 600px / 840px.
- Touch: pressables keep 40 px minimum under `@media (pointer: coarse)`.
- Light/dark stays per browser; text, spacing and colours are per account. Nothing accounts get defaults and are refused on save.
- AGENTS.md rules hold: theme colours only, notes on files, < 20 KB, three-file components, React < 19.4, theme.css generated only.

## Review Focus
1. Largest text with Roomy spacing on a phone: Today, Week and a task sheet must not scroll sideways. (Task 8)
2. A very light colour (#ffeb3b) or very dark one (#101010) must still give readable text: on-primary against primary at least 4.5:1, light and dark. (Task 11)
3. Two accounts on one browser (Pops, then Em): Em must not see Pops's sizes while the page loads. (Task 8)
4. A pomodoro break keeps its near-neutral look whatever colours are chosen. (Task 11)
5. Bad values sent to the server ("red", "#fff", text 3, space "x") are refused or cleaned, never saved. (Task 7)

---

## Release 1: the tidy-up (0.66.0)

### Task 1: Shared values in tokens.css
**Files:** Modify `stimworld/web/src/styles/tokens.css`; Test `stimworld/web/tools/tokens.test.mjs`
**Interfaces:** Produces the CSS names above (`--type-<style>` = `calc(Npx * var(--sw-text))/calc(Lpx * var(--sw-text)) var(--md-ref-typeface)`, `--sp-N`, `--icon-*`, `--layer-*`, `--dur-*`), with `--sw-text: 1; --sw-space: 1` on :root.
- [ ] Write `tokens.test.mjs`: reads tokens.css and asserts every name in Global Constraints is defined, `--type-body-md` contains `14px` and `20px`, `--sp-12` contains `12px` and `--sw-space`.
- [ ] Run `node --test tools/tokens.test.mjs` → FAIL (names missing).
- [ ] Add the values to tokens.css.
- [ ] Run → PASS. Commit "Shared sizes in tokens.css".

### Task 2: The rules check refuses hand-written sizes
**Files:** Modify `stimworld/web/tools/components.mjs`, `tools/components.test.mjs`
**Interfaces:** Produces `findSize(file) -> string | null` used in `checkComponents`; problem text names the token, e.g. `has its own text size, 13px. Use a text style, such as var(--type-body-md).`
- [ ] Tests, one each, broken on purpose in the made-up project's Dot.module.css: `font: 400 13px/20px x`, `font-size: 12px`, `padding: 6px`, `gap: 12px`, `border-radius: 10px`, `z-index: 5`, `@media (max-width: 700px)`, `transition: opacity 0.2s`; and in a .tsx `style={{ padding: 6 }}`. Each expects its problem. Allowed: `padding: 1px`, `border: 1px solid …`, `@media (max-width: 599px)`, `@media (pointer: coarse)`, `transition: none`, values inside `calc()` of a token, and anything in styles/.
- [ ] Run `node --test tools/components.test.mjs` → the new tests FAIL.
- [ ] Implement `findSize`; strip comments first, as `findColour` does.
- [ ] Run → PASS. Don't run `npm run check` yet (the app breaks it until Task 3). Commit.

### Task 3: Move the app onto the shared values
**Files:** Modify every `stimworld/web/src/app/**/*.module.css` and the .tsx files with inline sizes; a throwaway script outside the repo does the bulk.
- [ ] Run `npm run check` → many problems (the failing "test" for this task).
- [ ] Replace by rule: font shorthand → `font: <weight> var(--type-…)` (snap odd); font-size → the style's size via `var(--type-…-size)` if needed (add `--type-<style>-size` names to tokens.css for size-only uses); spacing px > 3 → `var(--sp-N)` (14 stays --sp-14; 30→32, 36→40, 44→48, 96/64 layout keep as --sp-64 or a fixed width if it's a width); radius → nearest --md-shape-*; z-index → layer; widths 520→599, 699→599, 899→839; durations → --dur-*.
- [ ] `npm run check` → "Every component follows the rules". `npm run build`, `npx vitest run` pass. Commit.

### Task 4: The valley's panels and shared styles
**Files:** Modify `stimworld/web/src/valley/**/*.module.css`, `styles/valley.css`, `styles/base.css`, `styles/drag.css`
- [ ] `npm run check` covers valley/ modules; move them as in Task 3. styles/*.css by hand to the same names (not checked; keep their colours).
- [ ] check, build pass. Commit.

### Task 5: Icons and touch size
**Files:** Modify `app/atoms/Icon.tsx`, `Icon.module.css`, `IconButton.tsx`, `IconButton.module.css`, `Button.module.css`, `Tick.module.css`
**Interfaces:** `Icon size` keeps taking a number (callers unchanged); it maps 16→sm, 18/20→md, 24→lg, 28/32/36→xl and renders `var(--icon-…)`.
- [ ] vitest: `iconSize(18) === "var(--icon-md)"`, `iconSize(36) === "var(--icon-xl)"` → FAIL, implement `iconSize(n: number): string` in Icon.tsx's state helper (`app/state/icons.ts`), PASS.
- [ ] Add `@media (pointer: coarse) { min-width: 40px; min-height: 40px }` to IconButton, Button, Tick.
- [ ] check, build. Commit.

### Task 6: Prove it and release 0.66.0
- [ ] `git worktree add ../before master`; `npm ci && npm run build` in both; `cd browser_tests && python compare.py ../../before ..`. Look at every picture in `differences/`; any not explained by a listed snap is a bug: fix and compare again.
- [ ] By hand (Playwright, 560/650/870/920 px wide): Today, Week, a task sheet; screenshots before/after.
- [ ] Affected browser checks, server tests unchanged. Version 0.66.0, CHANGELOG, AGENTS.md (the rules list gains rule 5b: "No sizes of its own: text, spacing, corners, layers, speeds and screen widths come from styles/tokens.css."). PR with the difference pictures; merge only when Pops approves the pictures (this release's merge waits for him).

## Release 2: text size and spacing (0.67.0)

### Task 7: Server keeps each account's appearance
**Files:** Create `stimworld/app/appearance.py`; Modify `app/api/settings.py`, `app/access/doors.py`, `app/access/viewer.py`, `app/engine/running.py`; Test `tests/test_appearance.py`, rows in `tests/test_access_levels.py`
**Interfaces:** `appearance_of(db, user_id) -> dict` ({"text": 1, "space": 1, "colours": {"home": None, "work": None, "both": None}, "same": False} by default); `clean_appearance(change: dict) -> dict` raises ValidationError; `PUT /api/appearance` body is a partial change, returns the account's appearance; state carries `appearance` for the viewer (defaults for Nothing).
- [ ] Tests: default; save text 1.1 and read it back; another account's save not seen; Nothing account PUT → 403; Assigned PUT → 200; bad values ("red", "#fff", text 3, space "x", unknown key) → 400 and nothing saved; colours lower-cased #rrggbb.
- [ ] Run → FAIL. Implement. Run → PASS, plus the whole suite. Commit.

### Task 8: The two controls
**Files:** Create `app/state/appearance.ts`; Modify `app/organisms/AppearanceCard.tsx` (+ gallery), `app/main.tsx` (apply early); Test `browser_tests/test_appearance.py` (COVERS AppearanceCard)
**Interfaces:** `applySizes(a: {text: number; space: number}): void` sets the two root properties; `setSizes(change)` saves through `act("PUT", "api/appearance", change)`; local copy in localStorage under `sw-appearance:<user_id>`, applied before state arrives only when the saved user matches.
- [ ] Browser checks: choose Larger → `--sw-text` is 1.1 and a task title's computed font-size is 15.4px; choose Compact → a task row is shorter; reload keeps both; on a phone at Largest + Roomy, Today/Week/task sheet have no sideways scroll and every IconButton is ≥ 40 px; as Em in the same browser, Pops's sizes don't show.
- [ ] Run → FAIL. Implement. Run → PASS. check, build, vitest. Commit.

### Task 9: Release 0.67.0
- [ ] Affected browser checks, server tests, version, CHANGELOG, DOCS.md Appearance section, PR, merge, install.

## Release 3: colours (0.68.0)

### Task 10: One colour recipe for the script and the app
**Files:** Create `stimworld/web/src/app/state/scheme.ts` (roles, markers, `schemeFor(hex: string, dark: boolean): Record<string, string>`); Modify `scripts/theme/make-theme.mjs` to import it (via a small build of the .ts, or keep the recipe in an `.mjs` both import: builder's call); add `@material/material-color-utilities` to web dependencies (same version as scripts/theme).
- [ ] Test: regenerate theme.css with the script → `git diff --exit-code stimworld/app/static/theme.css` (unchanged). vitest: `schemeFor("#a8612a", false)["--md-sys-color-primary"] === "#8a5023"` (today's Home light primary).
- [ ] FAIL → implement → PASS. Commit.

### Task 11: Your colours on screen
**Files:** Create `app/state/palette.ts`; Modify `AppearanceCard.tsx` (+ gallery), `app/state/appearance.ts`
**Interfaces:** `applyColours(c: {home?: string|null; work?: string|null; both?: string|null}, same: boolean): void` writes one `<style id="sw-colours">` with `:root[data-theme=light|dark][data-context=home|work|both]` blocks for chosen colours only; break keeps theme.css.
- [ ] vitest: for #ffeb3b and #101010, on-primary vs primary contrast ≥ 4.5 in light and dark; markers stay six distinct values; `same` writes all three contexts from one colour.
- [ ] Browser check: pick a Home colour → `--md-sys-color-primary` changes on Home in light and dark; Same colour everywhere → Work matches Home; reset → theme.css values; during a break the colour is unchanged from today's break look.
- [ ] FAIL → implement → PASS. check, build. Commit.

### Task 12: Release 0.68.0
- [ ] Affected browser checks, version, CHANGELOG, DOCS.md, PR, merge, install.
