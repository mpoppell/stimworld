# Testing foundations: design

Agreed with Matthew on 22 December 2026. Step 1 of the plan in the roadmap doc
("Stimworld roadmap: what ClickUp, Jira, Asana and Airtable do", Plan section).

## Intent

Stimworld is about to change a lot: connections for everything, access rules for several
Home Assistant accounts, and Wellbeing merged in. Before that, the build should catch what
reviews by hand have been missing ("Work null" on the phone chip, the Blueprint table at
phone width), and the security review's two P1s should be fixed. From now on every change
is checked against the access rules and covered by automatic tests (a standing rule).

## Goals

- Browser checks in CI at phone (390 px) and desktop (1,280 px) width for every view.
- One home for access tests, which step 3 extends to account levels.
- Known-vulnerability checks and dependency updates in the build.
- Safe links and protective headers (security review P1s).

## Non-goals

- Redesigning the Blueprint table for phones (roadmap item 20).
- Account levels and assigning (step 3).
- Judging Landfall's 3D scene: it gets load and no-errors checks only.

## Anti-goals

- A check that fails on things that aren't problems, so releases stall for nothing.
- Blocking a link type Matthew uses (mailto and tel stay allowed).

## Decisions (Matthew's)

1. A failed check stops the release. Claude reads the failure, fixes it, re-runs and carries
   on without asking, unless the fix needs Matthew's input.
2. Dependabot (Claude's call, as Matthew wasn't sure): weekly, grouped, one request per
   ecosystem at most (pip, GitHub Actions, Docker); security updates straight away. Merged
   with the next release once the tests pass on it.
3. Links: http, https, mailto and tel only. Anything else is refused when saved, and never
   made clickable when shown.
4. Stimworld is only shown inside Home Assistant, so framing is limited to the same origin.

## Design

### Browser checks (`browser_tests/`, new CI job `screens`)

- Python, pytest and Playwright (Chromium), so they sit beside the existing tests in one
  language.
- The job starts Stimworld in dev mode (`STIMWORLD_DEV=1`) with a fixture that seeds tasks
  (local, a Home Assistant list item, an Asana task with notes, a subtask, a dependency),
  places and things, a meeting, and a file-free Blueprint.
- For each width and each view (Today, Week, Streams, Blueprint tree, table and map,
  Settings, the open-task panel, Landfall), fail on: a page error or console error; visible
  text "null", "undefined" or "NaN" as a word; the page wider than the viewport (elements
  that scroll inside their own box are allowed).
- Flows: quick add a task; open it, edit the title and wait for autosave; complete it.
- Screenshots of every view are uploaded as a build artifact.
- `build` needs `screens` as well as `test` and `integration`.

### Access tests (`stimworld/tests/test_access.py`)

- Move the existing door tests here: only Home Assistant's proxy gets in; the integration
  endpoints need their key.
- Written as a table of (who, way in, expected) so step 3 adds rows for account levels and
  more ways in (search, connections, Landfall, sensors, to-do lists, Assist).

### Security checks in the build

- pip-audit on `stimworld/requirements.txt` in the `test` job.
- `.github/dependabot.yml` as in decision 2.

### Safe links

- Server: `link` and any `url`-type field on places and things go through the same check
  as task links, extended to mailto and tel. Refused with a plain message.
- Client: one `safeHref()` used wherever an address becomes a link, in the app and in
  Landfall; anything else is shown as text. Existing stored values are covered by this.

### Protective headers (middleware in `main.py`)

- `Content-Security-Policy`: `default-src 'self'`; `script-src 'self' 'nonce-…'` (a new
  nonce per page for the theme script and Landfall's inline script); `style-src 'self'
  'unsafe-inline'` (Landfall writes style attributes); `img-src 'self' data: blob:`;
  `connect-src 'self'`; `frame-src 'self'` (the floor map at /local/); `frame-ancestors
  'self'`; `object-src 'none'`; `base-uri 'none'`.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.

## Approaches considered

- Browser checks in Python with pytest (chosen): one language and runner with the existing
  tests. JavaScript Playwright Test was the alternative: a better test runner, but a second
  toolchain (Node) for a Python project.
- CSP with per-page nonces (chosen) against moving the two inline scripts into files: the
  nonce keeps Landfall's single-file page as it is.

## Left to the builder

The seed fixture's exact contents; which console messages count as errors; the release is
0.30.0.
