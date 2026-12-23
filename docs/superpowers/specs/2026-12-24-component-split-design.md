# Splitting Stimworld and the valley into components

Stimworld’s two big files become small, documented React components that you and a small model can each read in one go. Nothing should look or behave differently afterwards. This is step 1 of the main design, and it needs your approval before any code changes.

## Why it’s needed

| File | Size today | Problem for a small model |
| --- | --- | --- |
| Stimworld’s screens (`app.js`) | 293 KB, 4,782 lines | One small change means loading or searching all of it |
| Stimworld’s styles (`app.css`) | 98 KB, 1,360 lines | It’s hard to tell which screen a style belongs to |
| The valley (`landfall/index.html`) | 424 KB, 4,412 lines | About twice what the model can hold |
| Server files (`asana_sync.py`, `work.py`, `engine.py`) | 54, 50 and 38 KB | They’re already separate files, but each does several jobs |

## Built in React

You chose React on 24 December. The other two ways were plain browser files that import each other, and ordinary files loaded in order.

| Good | Bad |
| --- | --- |
| Models know React well, so a small one has more to go on | Every screen is rewritten, so more can break than with a plain split |
| Components, options and reuse are built in, which suits atomic design | The code has to be built before it runs |
| TypeScript catches a missing or misspelt option before anything runs | There are extra packages to keep up to date |

| Tool | Version | What it does |
| --- | --- | --- |
| React with TypeScript | 19.3 | The components |
| Vite | 8.4 | Builds the code, and shows changes live while working |
| React Three Fiber | 9.8 | Lets 3D models be React components |
| three.js | 0.188, up from r128 | Draws the valley. React Three Fiber needs a newer version than you have |

Home Assistant won’t notice the build. GitHub already makes the finished Stimworld image for each release, and the React build becomes one step of that. The local coder’s sandbox runs the same build for its checks.

## What a component looks like

Each component is one file, and every file starts with the same short note. Styles sit beside it under the same name.

```text
web/src/
  app/
    state/       your data, dates, saving, live updates
    atoms/       button, icon, chip, text field
    molecules/   task row, water meter, file strip
    organisms/   task sheet, planner, connect box, quick add
    pages/       Today, Week, Streams, Blueprint, Settings, Wall
  valley/
    world/       your live data, ground heights, picking and camera
    atoms/       colours, materials, basic shapes
    molecules/   window, chimney, flower box, solar panels, tree
    organisms/   each home, the hauler, clinic, station, your house
    land/        sky, hills, river, streets, grass
    panels/      task list, settings, building card
    tools/       editor, build mode
```

```tsx
/* Home (organism)
   For: one of the colony's homes.
   Remember: the same seed always gives the same house. */
type Props = { kind: HomeKind; size?: number; seed?: number; position: Position };

export function Home({ kind, size = 1, seed = 7, position }: Props) { … }
```

Placing a home in the valley then reads as `<Home kind="cabin" position={[620, 0, 800]} />`.

## How styling is organised

Shared choices live in one place, and each component keeps its own styles beside it.

| Layer | File | What it holds |
| --- | --- | --- |
| Theme | `styles/theme.css` | Stimworld’s colours for light, dark, Home, Work and Both. A script makes it today, and it stays as it is |
| Shared values | `styles/tokens.css` | Fonts, corner sizes, spacing and screen widths |
| Page basics | `styles/base.css` | The page background, default text and focus outline |
| Component | `TaskRow.module.css` beside `TaskRow.tsx` | Everything about how that one component looks, including on a phone |

- **Styles can’t leak.** These are CSS Modules, which come with Vite. A class in the task row’s file affects only the task row, so a model can change it without checking the rest of the app.
- **Colours come from the theme.** A component asks for `var(--md-sys-color-primary)`, never a colour code, and a check fails if it finds one.
- **Different looks are options.** You write `<Button kind="tonal">`. A bigger component never restyles a smaller one from outside. It only decides where the smaller one goes.
- **The valley’s panels have their own theme file,** because they look different on purpose: cream panels with Fredoka and Nunito lettering.
- **The valley’s 3D colours** stay in one palette file that every model uses. Colours typed straight into a model today move there under a name, with the same value.

## The rules

1. A component uses only smaller parts, never larger ones. When a small part needs something bigger to happen, such as opening a task, it’s given that action as an option.
2. Aim for under 12 KB a file, about 3,000 tokens. Over 20 KB fails the check.
3. Every component has its note and appears in the gallery with sample data.
4. Shared data changes in one place only, the file that owns it.
5. A new component is made only when no existing one fits.

An automatic check enforces rules 1 and 2, and that every component has a note and a gallery entry. Rules 4 and 5 are partly for the Reviewer.

## How AI finds its way

- **AGENTS.md** in the project holds the rules, how to run the checks, and where things are. Claude and the local coder read the same file.
- **The component map** has one line per component: what it’s for, what it uses, and what uses it. A script writes it from the code, and the tests fail if it’s out of date.
- **The gallery** is a page that shows each component on its own, and each 3D model on a plain stand. It opens at `/gallery` and isn’t in the menu.

A typical task then loads the rules, the map and two to five component files, instead of a file that doesn’t fit.

## How the 3D models move

The code that shapes each model stays as it is, wrapped in a React component. That keeps every wall and window exactly where it is now. The ground, streets and trees stay merged into a few large objects, because thousands of separate ones would be slow.

## How we’ll know nothing changed

- **Screens:** pictures of every view on phone and desktop, before and after, with the clock frozen. They must match exactly.
- **3D shapes:** a fingerprint of every object’s shape, colours, material and position. All 3,979 must match.
- **3D pictures:** each look, by day and night. The newer three.js draws very slightly differently, so these must stay within 1% of the picture visibly changed. You’ll see before and after pictures.
- **Actions:** the 28 screen tests, plus new ones written first for what they miss: dragging tasks, the planner, the column menu, the valley’s editor and build mode.

## What I’ve already tried

I tested this on a throwaway copy. Nothing in your project changed.

- **A real page:** I rewrote the Wall page in React inside the existing app, still using the old task rows. The page’s content came out identical, its button worked, and all 28 screen tests passed.
- **3D models:** the seven kinds of home appear as React components.
- **The newer three.js:** I drew the valley with the old and new versions, by day and night, in two of its four looks. At most 0.6% of the picture was visibly different.
- **Not tested yet:** loading speed through Home Assistant, the other two looks, splitting the styles, and the whole valley running in React.

## The order

| Stage | What | Release |
| --- | --- | --- |
| 1 | Safety checks, the React build, AGENTS.md, the map and the gallery page | Goes out with stage 2 |
| 2 | Stimworld’s screens and styles, smallest parts first | 0.32 |
| 3 | The valley: newer three.js first, then the panels, models and land | 0.33 |
| 4 | The three large server files, which stay in Python | 0.34 |

Old and new parts run side by side while screens move over one at a time, so the app works at every step. Each stage is its own branch and pull request. You look at it, and it’s released only when you say so.

Until stages 2 and 3 are finished, the big files shouldn’t be changed anywhere else, or that work would have to be moved across by hand.

## My calls, which you can change

- **TypeScript as well as React.** It gives the local coder clear error messages when it uses a component wrongly.
- **The valley still works as a Claude artifact.** The build will also make the single file you use there today. I haven’t tested that with React yet.
- **The gallery is a small page of our own,** not Storybook, so there’s less to install and update.
- **Opening shouldn’t get noticeably slower.** I’ll measure it before and after each stage.
- **No improvements along the way.** If I find a fault, I’ll list it for you and leave it as it is, so any difference in the checks is a real mistake.

## Not part of this

New features, a new look, and changes to your data, Home Assistant entities or n8n are separate work. The piper and ESP32 projects join later.
