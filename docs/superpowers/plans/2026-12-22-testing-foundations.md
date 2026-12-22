# Testing foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Browser checks and access tests in CI, dependency and vulnerability checks, safe links and protective headers, released as Stimworld 0.30.0.

**Architecture:** A shared server-side `safe_link()` guards every stored address; a client-side `safeHref()` guards every address that becomes a link. A response middleware adds the security headers, with a per-request nonce written into the two pages that carry inline scripts. A new `browser_tests/` suite drives a dev-mode server with Playwright and runs as its own CI job that the image build waits for.

**Tech Stack:** Python 3.13, FastAPI, pytest, Playwright for Python (Chromium), GitHub Actions, Dependabot, pip-audit.

**Spec:** `docs/superpowers/specs/2026-12-22-testing-foundations-design.md`

## Global Constraints

- Addresses people can save: `http:`, `https:`, `mailto:`, `tel:` only. Message when refused: "Links start with http://, https://, mailto: or tel:".
- Client links may also be Stimworld's own paths: starting with a single `/` (not `//`), or `#`.
- CSP (main app): `default-src 'self'; script-src 'self' 'nonce-{n}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'`.
- CSP (`/landfall` only) adds `https://fonts.googleapis.com` to `style-src` and `font-src 'self' https://fonts.gstatic.com` (Landfall loads Fredoka and Nunito from Google Fonts).
- Every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- Browser widths: 390 x 844 (phone, touch) and 1280 x 800 (desktop).
- A failed check stops the release; fix and re-run without asking unless the fix needs Matthew.
- Release: 0.30.0 in `stimworld/config.yaml` and `stimworld/app/__init__.py`, CHANGELOG entry, installed in Home Assistant.

## Review Focus

- A link stored before this release as `javascript:` (or `data:`, `vbscript:`, `JavaScript:` in mixed case) shows as plain text, not a link. Test: Task 4.
- Leading spaces or control characters before a scheme (`" javascript:"`, `"\tjavascript:"`) are refused on save and not linked. Test: Task 1 and Task 4.
- Stimworld's own relative links (`/todo?entity_id=…`, `/hassio/ingress/…`, `#/today`) still work. Test: Task 4.
- The floor map frame at `/local/floor_map/` still loads under the CSP (frame-src 'self'). Test: Task 2 asserts `frame-src 'self'`; Task 3's views check does not count a 404 from `/local/` in dev as a failure.
- A nonce is different on every request, so a cached page can't replay it. Test: Task 2.

---

### Task 1: `safe_link()` for every saved address

**Files:**
- Modify: `stimworld/app/work.py` (replace `_link` with `safe_link`, keep callers working)
- Modify: `stimworld/app/register.py` (check `details["link"]` and any custom field whose type is `"url"` in `create` and `update`)
- Test: `stimworld/tests/test_safe_links.py`

**Interfaces:**
- Produces: `safe_link(text: Any) -> str | None` in `app/work.py`: `None` for empty; the trimmed address (max 2000 characters) for the four allowed schemes, case-insensitive; raises `ValidationError` with the Global Constraints message otherwise.

- [ ] **Step 1: Write the failing tests**

```python
@pytest.mark.parametrize("ok", ["https://a.b", "HTTP://a.b", "mailto:me@x.au", "tel:+61400000000"])
def test_allowed_addresses(ok): assert safe_link(ok) == ok

@pytest.mark.parametrize("bad", ["javascript:alert(1)", "JavaScript:x", " javascript:x", "\tjavascript:x",
                                 "data:text/html,x", "vbscript:x", "file:///etc/passwd", "//evil.com", "ftp://x"])
def test_refused_addresses(bad):
    with pytest.raises(ValidationError, match="Links start with"): safe_link(bad)

def test_empty_is_none(): assert safe_link("  ") is None

def test_task_link_accepts_mailto(client): ...  # PATCH an item's link to "mailto:a@b.au" -> 200
def test_thing_link_refuses_javascript(client): ...  # POST /api/things details.link "javascript:x" -> 422
def test_custom_url_field_refuses_javascript(client): ...  # add a url field, then save "javascript:x" in it -> 422
```

- [ ] **Step 2: Run** `cd stimworld && python -m pytest tests/test_safe_links.py -q` — expect failures (no `safe_link`).
- [ ] **Step 3: Implement** `safe_link` (strip, then match `^(https?://|mailto:|tel:)` with `re.I` on the stripped text; reject any control character in it). Call it where `_link` was called, and in `register.py` for `link` and url-typed custom keys (look the type up in `self.fields()`).
- [ ] **Step 4: Run** the whole suite `python -m pytest -q` — all pass.
- [ ] **Step 5: Commit** `git commit -m "Safe links: http, https, mailto and tel only, for tasks, places and things"`

### Task 2: Security headers, nonce, and the access test file

**Files:**
- Modify: `stimworld/app/main.py` (a header middleware; `{{nonce}}` replaced per request in `index` and `landfall`)
- Modify: `stimworld/app/static/index.html`, `stimworld/app/static/landfall/index.html` (`nonce="{{nonce}}"` on the inline `<script>` tags)
- Create: `stimworld/tests/test_access.py` (moves `test_only_ingress_can_use_the_app` and `test_integration_needs_its_key` from `test_api.py`)

**Interfaces:**
- Produces: `csp(nonce: str, landfall: bool = False) -> str` in `app/main.py`, matching the Global Constraints strings exactly. Pages set `request.state.nonce = secrets.token_urlsafe(16)`; the middleware reads it (no nonce for non-HTML responses: `script-src 'self'`).
- Produces in `test_access.py`: a list `DOORS = [(who, method, path, headers, expected_status)]` and one parametrized `test_door(who, method, path, headers, expected_status)`. Step 3 of the plan adds rows.

- [ ] **Step 1: Write the failing tests**

```python
DOORS = [("outside", "GET", "/api/state", {}, 403),
         ("outside", "GET", "/", {}, 403),
         ("integration without key", "GET", "/api/integration/overview", {}, 401),
         ("integration with key", "GET", "/api/integration/overview", KEY, 200),
         ("ingress", "GET", "/api/state", {}, 200)]

def test_headers_on_every_response(client): # "/", "/api/state", "/static/app.js"
    # nosniff, no-referrer, and a CSP containing "frame-ancestors 'self'", "object-src 'none'", "frame-src 'self'"
def test_page_nonce_matches_script_and_changes(client):
    # nonce in CSP == nonce attribute on the inline script in "/"; two requests -> two different nonces
def test_landfall_allows_google_fonts_only_there(client):
    # "/landfall" CSP contains fonts.googleapis.com and fonts.gstatic.com; "/" CSP contains neither
```
Keep the rest of the old integration test's flow (add, timer, complete, context) in `test_access.py` as `test_integration_flow_with_key`.

- [ ] **Step 2: Run** `python -m pytest tests/test_access.py -q` — header and nonce tests fail.
- [ ] **Step 3: Implement** the middleware and `csp()`; replace `{{nonce}}` in the two pages per request (the index HTML is currently read once at startup: keep that, replace per request).
- [ ] **Step 4: Run** `python -m pytest -q` — all pass, and `test_api.py` no longer has the two moved tests.
- [ ] **Step 5: Commit** `git commit -m "Security headers with a per-page nonce; access tests in one place"`

### Task 3: Browser checks at phone and desktop width

**Files:**
- Create: `browser_tests/requirements.txt` (`pytest`, `playwright`, pinned to current versions)
- Create: `browser_tests/conftest.py`
- Create: `browser_tests/test_views.py`
- Create: `browser_tests/pytest.ini` (`testpaths = .`)

**Interfaces:**
- Produces fixture `server` (session): starts `python -m app.main` from `stimworld/` with `STIMWORLD_DEV=1`, `STIMWORLD_DATA_DIR=<tmp>`, a free `STIMWORLD_PORT`, waits for `/api/state`, seeds data, yields the base URL, stops the process.
- Produces fixture `page_at(width_name)` -> a Playwright `Page` with the width from Global Constraints, collecting `pageerror` and console `error` messages (ignoring "Failed to load resource" for `/local/` paths) into `page.errors`.
- Produces `check_page(page, name)`: asserts no errors; no visible text matching `\b(null|undefined|NaN)\b` in `document.body.innerText`; `document.documentElement.scrollWidth <= innerWidth + 1`; saves `screenshots/<width>-<name>.png`.
- Seed (via the API, plus one direct SQLite insert for the Asana task): a local task with a link, a subtask and a dependency, a task in a stream, an Asana task with an empty "Notes / Next Steps" field, a home with a room and three things (one with a `link` detail).

- [ ] **Step 1: Write the tests**

```python
VIEWS = ["#/today", "#/week", "#/streams", "#/blueprint:tree", "#/blueprint:table", "#/blueprint:map", "#/settings"]

@pytest.mark.parametrize("width", ["phone", "desktop"])
@pytest.mark.parametrize("view", VIEWS)
def test_view_is_clean(server, page_at, width, view): ...  # Blueprint mode set through localStorage "sw-bp-mode" before load

@pytest.mark.parametrize("width", ["phone", "desktop"])
def test_open_task_panel_is_clean(server, page_at, width): ...  # openPanel on the Asana task: no "null" under its empty notes field

@pytest.mark.parametrize("width", ["phone", "desktop"])
def test_landfall_loads(server, page_at, width): ...  # "/landfall": no page errors; skip the null-text and width checks

def test_add_edit_complete(server, page_at): ...
    # desktop: quick add "Buy bulbs #chores today"; open it; change title to "Buy LED bulbs";
    # wait for "Saved" in #save-status; GET /api/state shows the new title; complete it; it's in Done today
```

- [ ] **Step 2: Run** `cd browser_tests && pip install -r requirements.txt && python -m playwright install --with-deps chromium && python -m pytest -q`. Any real failure found here is a bug to fix in this task (for example the Blueprint table if it makes the page itself wider than the phone): fix it, re-run, carry on.
- [ ] **Step 3: Commit** `git commit -m "Browser checks for every view at phone and desktop width"`

### Task 4: `safeHref()` wherever an address becomes a link

**Files:**
- Modify: `stimworld/app/static/app.js` (every `href:` built from data: item and source links, calendar links and Join, Asana links, Blueprint url fields, file links)
- Modify: `stimworld/app/static/landfall/index.html` (`P.link.href`)
- Test: `browser_tests/test_links.py`

**Interfaces:**
- Produces: `safeHref(href: string) -> string | null` in `app.js` and the same function in Landfall: returns `href` for the four schemes (case-insensitive, after trimming) or a path starting with a single `/` or with `#`; otherwise `null`. Where it returns `null`, the address shows as plain text and nothing is clickable.

- [ ] **Step 1: Write the failing test**

```python
def test_stored_bad_link_is_not_clickable(server, page_at):
    # insert a thing with details {"link": "javascript:alert(1)"} straight into SQLite (bypassing safe_link);
    # open it in the Blueprint: no <a> whose href starts with "javascript:" anywhere on the page;
    # the text "javascript:alert(1)" is shown
def test_own_paths_still_link(server, page_at):
    # a Home Assistant list task shows its "Open the list in Home Assistant" link with href "/todo?entity_id=todo.shopping_list"
```

- [ ] **Step 2: Run** `python -m pytest browser_tests/test_links.py -q` — the first test fails.
- [ ] **Step 3: Implement** `safeHref` and route each data-built `href` through it.
- [ ] **Step 4: Run** `python -m pytest browser_tests -q` and `cd stimworld && python -m pytest -q` — all pass.
- [ ] **Step 5: Commit** `git commit -m "Links are checked again before they can be tapped"`

### Task 5: CI and Dependabot

**Files:**
- Modify: `.github/workflows/build.yaml` (`pip-audit -r requirements.txt` in `test`; new `screens` job; `build.needs: [test, integration, screens]`)
- Create: `.github/dependabot.yml`

**Interfaces:**
- `screens` job: ubuntu-latest, Python 3.13, installs `stimworld/requirements.txt` and `browser_tests/requirements.txt`, `python -m playwright install --with-deps chromium`, runs `python -m pytest -q` in `browser_tests/`, and always uploads `browser_tests/screenshots/` with `actions/upload-artifact@v4` named `screenshots`.
- `dependabot.yml`: version 2; ecosystems `pip` (`/stimworld`), `pip` (`/browser_tests`), `github-actions` (`/`), `docker` (`/stimworld`); each `schedule.interval: weekly` with one `groups` entry covering all updates (`patterns: ["*"]`). Security updates are on by default.

- [ ] **Step 1: Make the changes** and push.
- [ ] **Step 2: Watch the run**: `gh run watch <id> -R mpoppell/stimworld --exit-status`. Expected: `test`, `integration` and `screens` pass, and `screenshots` is attached. On failure: read the log, fix, push again, until it passes.
- [ ] **Step 3: Commit** (the push in Step 1 is the commit: `"CI: browser checks, pip-audit, Dependabot"`)

### Task 6: Release 0.30.0

**Files:**
- Modify: `stimworld/config.yaml`, `stimworld/app/__init__.py` (0.30.0), `stimworld/CHANGELOG.md`, `stimworld/DOCS.md` (which links are accepted)

- [ ] **Step 1: Write the changelog** entry: links (http, https, mailto, tel; older bad links show as text), protective headers, and the new checks every release passes.
- [ ] **Step 2: Push**, watch the build to green (fix and re-run on failure), then in Home Assistant run `check_updates` and `update` for `46bb3d1f_stimworld`, and confirm version 0.30.0 is running.
- [ ] **Step 3: Check it in Home Assistant**: open Stimworld through the panel; the floor map in the Blueprint and Landfall both load (the CSP isn't blocking them).
