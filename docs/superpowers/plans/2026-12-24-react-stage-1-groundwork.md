# React stage 1: groundwork Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything the move to React needs before a single screen moves: proof that nothing changed, tests for the untested actions, the build, the component rules, and a gallery.

**Architecture:** The React code lives in `stimworld/web` and builds into `stimworld/app/static/dist`. In this stage only `/gallery` uses it; the app and the valley still run the old files. `browser_tests/compare.py` draws two copies of Stimworld from the same recorded data and a frozen clock and compares them.

**Tech Stack:** React 19.3 (below 19.4, for React Three Fiber 9.8 in stage 3), TypeScript, Vite 8.4, Playwright, pytest.

**Spec:** `docs/superpowers/specs/2026-12-24-component-split-design.md`

## Global Constraints

- Nothing in the app or the valley looks or behaves differently. `app.js`, `app.css` and `landfall/index.html` are not edited.
- The version stays 0.31.0. Stage 1 goes out with stage 2.
- A component file over 20 KB fails the check; aim for under 12 KB.
- A component imports only from lower levels: state, atoms, molecules, organisms, pages (app); world, atoms, molecules, organisms, land, panels, tools (valley).
- Every component starts with a note (`Name (level)`, then `For:`) and has a `Name.gallery.tsx` beside it.
- No colour codes in a component's CSS or TSX.
- No new server permissions: the existing Content-Security-Policy stays as it is.

## Review Focus

- The gallery is asked for when the build is missing (running from source): a plain message and a 404, and the app still works.
- Stimworld opened through Home Assistant's address (a long path prefix): every built file must load with a relative address.
- A comparison where one side fails to load must fail, never count as "the same".
- A Raspberry Pi (arm64) image build: the build stage must not depend on the processor type of the result.
- A colour code hidden in a style option in TSX, or an import that goes up a level through `../`: the check must catch both.

---

### Task 1: Compare two copies of Stimworld

**Files:** Create `browser_tests/compare.py`, `browser_tests/test_compare.py`; modify `browser_tests/conftest.py` (take `start_server(app_dir, data, ha_url)` out of the `server` fixture).

**Interfaces:** `python compare.py OLD_DIR NEW_DIR [--out DIR]` exits 0 when all match, 1 with a list of what differs. `differs(a: bytes, b: bytes) -> str | None` compares two PNGs. `VALLEY_PRINT` is the script that fingerprints the 3D scene.

- [ ] Tests first: identical folders give no differences for one view; a changed colour in `app.css` is reported by name; a nudged part in the valley is reported by the fingerprint; a page that throws an error is reported.
- [ ] Record the old copy's `api/**` answers and valley data once, freeze the page clock at that moment, and answer both copies from the recording.
- [ ] Views, each at phone and desktop: today, week, streams, blueprint tree and table, settings, wall, task panel, planner, search, add a connection; today in dark, home and work. Valley: fingerprint, plus diorama and watercolour by day and night at desktop width.
- [ ] Run against `git worktree` of master and this branch: all match.

### Task 2: Tests for the untested actions

**Files:** Create `browser_tests/test_actions.py`, `browser_tests/test_valley_actions.py`.

- [ ] Drag a task by its handle below another in Today: the saved order changes.
- [ ] Drag a task to another day in Week: `planned_day` changes.
- [ ] Planner: drag a task onto the day sets `planned_time`; removing it clears it.
- [ ] Blueprint table column menu: hide a column; filter by name leaves only matches.
- [ ] Valley editor: opens, search narrows the list, picking a model shows its name, closes again.
- [ ] Valley build mode: placing a bench lowers supplies and is still there after a reload; removing it refunds.
- [ ] Each test must fail when its action is broken: check by blocking the call it depends on.

### Task 3: The React build and the gallery

**Files:** Create `stimworld/web/{package.json,package-lock.json,tsconfig.json,vite.config.ts,gallery.html}`, `stimworld/web/src/gallery/*`, `stimworld/web/src/app/atoms/{Icon,Button,IconButton}.tsx` with `.module.css` and `.gallery.tsx`, `stimworld/.dockerignore`; modify `stimworld/Dockerfile`, `stimworld/app/main.py`, `.gitignore`. Test: `stimworld/tests/test_gallery.py`, `browser_tests/test_gallery.py`.

- [ ] `GET /gallery` serves the built page with every file address relative to the app; 404 with "The gallery hasn't been built" when it's missing.
- [ ] The React Button, IconButton and Icon have the same computed styles and size as the old ones, in light and dark.

### Task 4: Component rules and the map

**Files:** Create `stimworld/web/tools/components.mjs`, `stimworld/web/tools/components.test.mjs`, `docs/COMPONENTS.md` (written by the script), `AGENTS.md`, `CLAUDE.md` (points to it).

**Interfaces:** `checkComponents(root) -> string[]` problems; `componentMap(root) -> string`; `npm run map` writes the map; `npm run check` runs the types, the rules and "is the map current".

- [ ] One test per rule: import up a level, over 20 KB, no note, no gallery entry, colour code in CSS, colour code in TSX, map out of date, and a clean component passes.

### Task 5: GitHub checks

**Files:** Modify `.github/workflows/build.yaml`, `.github/dependabot.yml`, `README.md`.

- [ ] `screens` builds the React code and runs `npm run check` and `npm test` first; on a pull request a `compare` job runs `compare.py` against the target branch.
- [ ] Dependabot watches `stimworld/web`, and leaves React 19.4 and later alone until React Three Fiber supports it.

### Closing checks

- [ ] All unit, screen and web tests pass; `compare.py` against master finds no differences.
- [ ] `git diff --stat master -- stimworld/app/static/app.js stimworld/app/static/app.css stimworld/app/static/landfall` is empty.
