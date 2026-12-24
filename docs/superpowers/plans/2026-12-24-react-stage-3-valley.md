# Stage 3: the valley moves to React

**Goal:** Landfall is made of small, typed, documented files under `stimworld/web/src/valley/`, with React panels and React Three Fiber models, on three.js 0.188. `static/landfall/index.html` and `three.min.js` are gone. Nothing looks or works differently. Released as 0.33.0, only when Pops says so.

**Architecture:** The old page is one script whose order matters: a shared random seed, lists that later parts add to, and about 47 names used before they're defined. So the shapes keep their code, moved into modules by a script and not retyped. Anything that used to happen while the page loaded becomes a named `build…()` function, and one file, `valley/tools/buildValley.ts`, calls them in the old order. React then shows the result: React Three Fiber mounts the built models, and React draws every panel from one small store in `valley/world/`. The game's own frame loop and painting pass stay, outside React, because they run 60 times a second.

**Spec:** `docs/superpowers/specs/2026-12-24-component-split-design.md`

## Global constraints

- All of `AGENTS.md`: folder sizes, notes, 20 KB limit (aim for 12), colours only in `valley/atoms/palette.ts`, gallery entries.
- three 0.188.0, @react-three/fiber 9.8.2, React below 19.4.
- Old look on the new three.js: `ColorManagement` off, linear output, light strength times π, `RedFormat` for `LuminanceFormat`, `WebGLRenderTarget` with `samples` for the multisample target.
- Every object's shape, colours, material and position matches 0.32 exactly. Pictures: at most 1% of pixels visibly changed (more than 16 shades), for all four looks, by day and by night. Panels: pictures match exactly.
- Saved data keeps its names and shape: every `landfall-*` key in the browser, `layout/valley`, `review/notes`, `review/img-*`.
- `window.STIMWORLD`, the `#edit/…` address, and the ids the tests use (`#edTree`, `#bbTools` and so on) stay.
- No improvements along the way. Faults found are listed for Pops.
- Version, `CHANGELOG.md` and the release come last.

## Review focus

- Two quick actions on one task, or a dose, before the first is answered: neither is lost and nothing is counted twice.
- A live update while someone types a note in the editor, or halfway through drawing a road: nothing typed or drawn is lost.
- A layout saved by 0.32, with moved, replaced and added buildings, roads and plots: it opens the same.
- Home Assistant's long address: the script, fonts and `api/…` calls still load.
- A browser with storage blocked, or a picture that isn't a picture: a message, not a blank valley.

## Tasks

Each ends with the affected browser tests, `npm run check`, `npm test`, `compare.py --only valley`, and a commit.

1. **Safety net, on the old code first.** `browser_tests/test_valley_panels.py` and more in `test_valley_actions.py`: list and tabs, a task's card, finish, reopen, focus, shift, water, a dose taken and snoozed, settings, look, time, keys, camera buttons; editor search, verdict, note, picture, move, turn, lift, swap, add, remove, hour, the `#edit` address; build road, zone, undo, refund. `compare.py` gains all four looks, a day and a night, the valley's panels on phone and desktop, and the time to open. Every new test passes on 0.32 before anything moves.
2. **Modules on the new three.js.** A script cuts the page into `web/src/valley/` files, adds imports and exports, moves colours to `palette.ts`, and turns load-time code into `build…()`. `web/landfall.html` is built by Vite; `/landfall` serves it with `window.STIMWORLD` written in. Names read by the tests stay reachable through `src/for-tests.ts`' pattern. `compare.py` passes.
3. **Types and notes.** Every file is `.ts` that passes `tsc` strictly, has its note, sits in a folder of the right size and is under the limit. Parts that reached upwards are given what they need as an option.
4. **Panels in React.** `world/store.ts` (`useValley()`, `changed()`), then HUD, water, settings, task list, card, clinic note, toast, camera buttons, each with CSS Modules and gallery entries; the valley's own `styles/valley-theme.css`.
5. **Editor and Build in React.** Outliner, inspector, place controls, notes and pictures, and the build bar, over the untouched 3D logic.
6. **Models as components.** `<Home kind="cabin" position={…} />` and the same for trees, bridges, ruins, landmarks, decorations and people, on a 3D stand in the gallery. The valley's scene is mounted through React Three Fiber.
7. **Finish.** The single-file copy for a Claude artifact (`npm run build:single`), old page and `three.min.js` removed, `AGENTS.md`, `README.md` and the map updated, opening time measured, full tests, one fresh review, 0.33.0, pull request.
