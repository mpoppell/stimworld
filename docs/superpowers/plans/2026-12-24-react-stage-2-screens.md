# Stage 2: the screens move to React

**Goal:** Every Stimworld screen is made of small React components, and `app.js` and `app.css` are gone. Nothing looks or works differently. Released as 0.32.0, only when Pops says so.

**Architecture:** The old code is first cut into modules as it is (`web/src/old/`) and built by Vite. Then one area at a time is rewritten as components, in place, with the app working after every step. While both exist, `web/src/app/state/` holds the only copy of the data. React components read it with a hook, and the old code draws again when it changes. `old/` may use anything. Nothing in `app/` may use `old/`, apart from pages that still hold an unconverted part through `src/bridge/`.

**Spec:** `docs/superpowers/specs/2026-12-24-component-split-design.md`

## Global constraints

- All of `AGENTS.md`. The valley isn't touched.
- Same pictures: `compare.py` against 0.31.0 finds nothing, for every view. Same actions: every browser test passes. Tests may change how they reach a thing, never what they expect.
- Every part converted in a step loses its old module and its rules in `app.css` in the same step.
- What someone typed, where they had scrolled and what had focus survive a live update, as they do today.
- Version numbers, `CHANGELOG.md` and the release come last.

## Review focus

- A live update arriving while someone types in the task sheet, quick add or a Blueprint cell: nothing typed is lost.
- Dragging on a phone while an update arrives: the drag carries on.
- Home Assistant's long address: every file and link still loads.
- An old page left open across the update: it reloads its files without a blank screen.
- Unsafe links (`javascript:`) from Asana, Gmail and the Blueprint stay plain text.

## Tasks

Each ends with the affected browser tests, `npm run check`, `npm test`, the comparison for the affected views, and a commit.

1. **Cut and build.** `app.js` becomes modules in `web/src/old/`, unchanged except for imports and exports. `index.html` moves to `web/` and Vite builds it. `/` serves the build, and says so plainly when there isn't one. The names the browser tests use stay on `window`.
2. **State.** `app/state/`: `store.ts` (server data, screen choices, `useStore`), `api.ts` (calls, `act`, live updates), `dates.ts`, `lookup.ts`, `filters.ts`, `links.ts` (safe addresses), `theme.ts`, typed, each with unit tests. The old modules import them.
3. **Small parts.** Atoms: Chip, Segments, TextField, Toast, Spinner, Banner. Molecules: TaskRow, Section, WaterMeter, FileStrip, Menu, Dialog. Each has gallery examples matched against the old markup, as the first three were.
4. **Frame and simple pages.** App bar, timer, Home/Work switch, navigation, toolbar and filters; Wall, Streams, Today with its schedule.
5. **Week and dragging.** Week, and one drag tool shared by lists, days and the planner.
6. **Overlays.** Task sheet, meeting, outline, quick add, connect box, search (Ctrl+K), planner.
7. **Settings and setup.** Settings, Asana card, Gmail and Asana setup, connections.
8. **Blueprint.** Tree, table and cells, column menu, saved views, rules, thing sheet, files, floor map.
9. **Finish.** Remove `old/`, `bridge/`, `app.js` and `app.css`. Add a rule that nothing brings them back. Full test run, one fresh review, version 0.32.0, pull request.
