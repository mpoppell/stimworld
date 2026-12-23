# Working on Stimworld

For every AI that works here, Claude and the local coder alike. People: see [README.md](README.md).

Stimworld is a Home Assistant app: a Python server (`stimworld/app`), screens in the browser, and a 3D valley called Landfall.

## Find your way

`stimworld/web/src/old/` is the old code, cut into files as it was. It's being rewritten into `app/` a part at a time (`docs/superpowers/plans/2026-12-24-react-stage-2-screens.md`), so add nothing new to it.

Read this file, then [docs/COMPONENTS.md](docs/COMPONENTS.md) (what each component is for, what it uses, what uses it), then only the files you need.

| For | Look in |
| --- | --- |
| React components | `stimworld/web/src/app`, and later `stimworld/web/src/valley` |
| Screens not moved to React yet | `stimworld/web/src/old`, with their styles in `stimworld/app/static/app.css` |
| The valley, not moved to React yet | `stimworld/app/static/landfall/index.html` |
| The server | the table "Where things are" in [README.md](README.md) |
| Approved designs and plans | `docs/superpowers/` |

`app.css` and the valley's `index.html` are far too big to read whole. Search them for the function or heading you need, and read around it.

## Rules for components

The code is moving to React a stage at a time, so many of these folders don't exist yet. Make one when the first file for it arrives.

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
3. A component is three files with one name: `Name.tsx`, `Name.module.css` for its styles, and `Name.gallery.tsx` with examples using made-up data (`src/gallery/sample.ts` has some for parts that read the shared data). A page needs no gallery file, because it's seen in the app. A test must cover anything it does beyond showing what it's given.
4. Every `.ts` and `.tsx` file in these folders, except the `.gallery.tsx` ones, starts with its note, in this exact shape:

   ```tsx
   /* Button (atom)
      For: anything you press that has words on it.
      Remember: use "filled" for the one main action on screen, and quieter kinds for the rest. */
   ```

5. No colours of its own. Use the theme, such as `var(--md-sys-color-primary)`, or `valley/atoms/palette.ts` for 3D models.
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
| `browser_tests` | `python compare.py ../../before ..` | That the screens look the same as before. Pictures of anything that doesn't go in `differences/` |

`compare.py` needs a copy of the code from before your change. Make it once, from the top folder, with `git worktree add ../before master`, then `npm ci && npm run build` in its `stimworld/web`. Add `--only today week` to check just those views. It only sees screens and the valley: changes in the server need the tests in `stimworld/tests`.

Write the test first, and see it fail. Never change a test only to make it pass.

## Leave alone

- `theme.css` is made by `scripts/theme/make-theme.mjs`, and `docs/COMPONENTS.md` by `npm run map`.
- React stays below 19.4 until React Three Fiber supports it.
- Database changes go at the end of `stimworld/app/db.py`. Never edit one that has already run.
- Nothing is released or merged unless Pops says so.
