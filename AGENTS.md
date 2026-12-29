# Working on Stimworld

For every AI that works here, Claude and the local coder alike. People: see [README.md](README.md).

Stimworld is a Home Assistant app: a Python server (`stimworld/app`), screens in the browser, and a 3D valley called Landfall.

## Find your way

Read this file, then [docs/COMPONENTS.md](docs/COMPONENTS.md) (what each component is for, what it uses, what uses it), then only the files you need.

| For | Look in |
| --- | --- |
| Every screen, as React components | `stimworld/web/src/app` |
| The valley: its 3D models and its panels | `stimworld/web/src/valley`, built in order by `tools/Valley.tsx` |
| The server | the table "Where things are" in [README.md](README.md) |
| Approved designs and plans | `docs/superpowers/` |

Server files follow rule 2 below too (under 20 KB, aim for 12), checked by `stimworld/tests/test_server_files.py`. The large parts of the server are folders of small files, one job each: `work`, `asana_sync`, `engine`, `register` and `api`. Each folder's `__init__.py` puts the class together from its parts, so a new method goes in the part for its job. Every file in those folders starts with its note:

```python
"""Streams (work)
For: making, changing and ordering streams, and which streams a task is in.
Remember: a stream's key is made from its first name and never changes."""
```

## Rules for components

In `state`, `store.ts` holds the one copy of everything: `S` is the data from the server, and `ui` is what's chosen on this screen. A component reads both with `useStore()`. Change the server's data with `act()` from `api.ts`, and call `changed()` after changing `ui`.

In `world`, small files each hold one kind of data: `day.ts` is your day (`DATA`), `chosen.ts` what's picked, `view.ts` the camera. A panel reads them with `useValley()`. Call `changed()` from `world/changes.ts` after changing any. A new 3D model is a function that returns a three.js group, and `<Piece make={…} position={[x, y, z]} />` puts it in the valley, as `<Home kind="cabin" />` does. The ground, streets and trees are merged into a few big objects to stay quick, so they're drawn by plain functions in `land`.

Folders go from small to large. A file may use its own size or smaller, never larger.

| Size | In `app/` | In `valley/` |
| --- | --- | --- |
| 0 | `state`: data, dates, saving | `world`: live data, ground heights, camera |
| 1 | `atoms`: button, icon | `atoms`: colours (`palette.ts`), materials, basic shapes |
| 2 | `molecules`: task row | `molecules`: window, chimney, tree |
| 3 | `organisms`: task sheet, planner | `organisms`: a home; `land`: hills, river; `panels`: task list, settings |
| 4 | `pages`: Today, Week | `tools`: editor, build mode |

1. When a small part needs something bigger to happen, it's given that action as an option, such as `onOpen`.
2. Aim for under 12 KB a file. Over 20 KB fails the check.
3. A component is three files with one name: `Name.tsx`, `Name.module.css` for its styles, and `Name.gallery.tsx` with examples using made-up data (`src/gallery/sample.ts` has some for parts that read the shared data). A page or a tool needs no gallery file, because it's seen in the app or the valley. A 3D model goes on a `<Stand>`, and a valley panel in a `<Screen>`, both from `src/gallery`. A test must cover anything it does beyond showing what it's given.
4. Every `.ts` and `.tsx` file in these folders, except the `.gallery.tsx` ones, starts with its note, in this exact shape:

   ```tsx
   /* Button (atom)
      For: anything you press that has words on it.
      Remember: use "filled" for the one main action on screen, and quieter kinds for the rest. */
   ```

5. No colours of its own. Use the theme, such as `var(--md-sys-color-primary)`, or `valley/atoms/palette.ts` for 3D models. The theme's source colours are in `app/state/scheme.ts`.
   No sizes of its own either: text, spacing, corners, icons, layers, speeds and screen widths come from `styles/tokens.css` (`var(--type-body-md)`, `var(--sp-8)`, `var(--md-shape-sm)`, `var(--layer-menu)`, `var(--dur-short)`; screen widths 599, 839, 1179 or 1499 px). They follow Settings → Appearance. Spacing that isn't a step is a sum of steps, such as `calc(var(--sp-40) + var(--sp-4))`. The valley's panels keep their own text sizes and corners in `styles/valley.css`.
6. A different look is an option, such as `<Button kind="tonal">`. A bigger component only decides where a smaller one goes, and never restyles it.
7. Shared data changes in one place only: the `state` or `world` file that owns it.
8. Make a new component only when none in the map fits.

## Check your work

Set up once, from the project's top folder:

```bash
pip install -r stimworld/requirements.txt -r browser_tests/requirements.txt pytest
python -m playwright install chromium
cd stimworld/web && npm ci
```

Then run what your change touches, from the folder named. Everything must pass before you say it's done.

| Folder | Command | Checks |
| --- | --- | --- |
| `stimworld/web` | `npm run map` | Nothing: it rewrites the map. Run it after adding, renaming or re-describing a file |
| `stimworld/web` | `npm run check` | Types, the rules above, and that the map is current |
| `stimworld/web` | `npm test` | The rules check itself |
| `stimworld/web` | `npm run build` | The build. Stimworld and the screen checks use its result, so run it after every change |
| `stimworld` | `python -m pytest -q` | The server |
| `browser_tests` | `python -m pytest -q` | Every screen on phone and desktop, in a real browser |
| `browser_tests` | `python compare.py ../../before ..` | That the screens look the same as before. Pictures of anything that doesn't go in `differences/`. The local coder only, see below |

`compare.py` needs a copy of the code from before your change. Make it once, from the top folder, with `git worktree add ../before master`, then `npm ci && npm run build` in its `stimworld/web`. Rebuild both copies before each comparison. Add `--only today week` to check just those views. It only sees screens and the valley: changes in the server need the tests in `stimworld/tests`.

The local coder runs the comparison on its own machine, for any change that touches screens or the valley, before opening the pull request. Draw the before and after on that one machine, never one against GitHub's pictures. Don't decide whether a difference is meant: put the pictures from `differences/` in the pull request, or write "No differences", and Pops decides. Other AIs don't run it for now.

On GitHub the comparison runs only when asked, to save build minutes: add the label `compare` to the pull request. To compare a newer push, remove the label and add it again. Use it when the local coder's machine is off, or for changes made elsewhere.

The browser checks take a while, so you run only the ones your changes reach: `python affected.py BASE` in `browser_tests` names them, following the component map from what changed up to everything that uses it. Each test file says what it checks in `COVERS` (component names, or folders such as `"valley/"`); give a new test file its `COVERS`, or it runs on every change. Run that choice while working, before you open a pull request: `python -m pytest -q $(python affected.py master)`. GitHub doesn't run the browser checks on each change: it runs all of them once a day at 5:00 Melbourne time, and on a pull request with the label `full`. A morning failure is fixed first, before new work.

Write the test first, and see it fail. Never change a test only to make it pass.

## Privacy

Each Home Assistant account has a level: Everything, Assigned (only what's assigned to it) or Nothing. `stimworld/app/access/` decides what each sees.

- A new route is closed to Assigned and Nothing accounts until it's added to `ASSIGNED` in `access/doors.py` on purpose. Add a row for it to `stimworld/tests/test_access_levels.py` either way.
- Anything that shows tasks, places or things goes through `Viewer.filter_state`, `filter_outline` or `filter_game`, never straight from the database.
- Home Assistant's own entities (the overview, to-do lists, sensors) are seen by every account, so they never carry anything marked Health.
- Hiding something on screen (`state/access.ts`) is only tidiness. The server must refuse it too.
- `health.db` (from Wellbeing) is all Health. Only `stimworld/app/health/` opens it, and its routes are for Everything accounts until the Health area brings its own rules.

## Leave alone

- `theme.css` is made by `scripts/theme/make-theme.mjs`, and `docs/COMPONENTS.md` by `npm run map`.
- React stays below 19.4 until React Three Fiber supports it.
- Database changes go at the end of `stimworld/app/db.py`. Never edit one that has already run.
- Nothing is released or merged unless Pops says so.
