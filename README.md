# Stimworld for Home Assistant

A Home Assistant app for home and work tasks in one place: a Home / Work / Both switch that follows your working hours and where you are, streams of related work, a pomodoro timer with phone notifications, and two-way sync with your Home Assistant to-do lists.

Adapted from the "personal work hub with a game mode" design brief. See [docs/PLAN.md](docs/PLAN.md) for the decisions made and the roadmap.

## Install

1. In Home Assistant, go to **Settings → Apps → App store**.
2. Open the **⋮** menu, choose **Repositories**, and add `https://github.com/mpoppell/stimworld`.
3. Find **Stimworld** in the store, install it, then start it with **Show in sidebar** turned on.
4. Restart Home Assistant when it asks, then add **Stimworld** under **Settings → Devices & services** for the entities, to-do lists and actions.

How to use it: [stimworld/DOCS.md](stimworld/DOCS.md).

## Releasing a new version

1. Bump `version` in `stimworld/config.yaml` and `__version__` in `stimworld/app/__init__.py`. Bump `version` in `stimworld/integration/stimworld/manifest.json` only when the integration itself changed: a new integration version makes Home Assistant ask for a restart.
2. Add a `## <version>` entry to `stimworld/CHANGELOG.md`.
3. Push to `master`. GitHub Actions runs the tests, then builds images for amd64 and aarch64 and publishes them to GitHub Container Registry. Home Assistant offers the update once the store refreshes.

The tests fail if the version numbers differ or the changelog entry is missing.

The first time the images are published, make the `amd64-stimworld` and `aarch64-stimworld` packages public under your GitHub profile → **Packages**, so Home Assistant can download them.

## Development

```bash
cd stimworld
pip install -r requirements.txt pytest
python -m pytest
STIMWORLD_DEV=1 STIMWORLD_DATA_DIR=./devdata python -m app.main   # http://localhost:8099
```

In dev mode the app accepts requests from anywhere and has no Home Assistant connection. Inside Home Assistant it only accepts requests through ingress, plus the companion integration's, which carry their own key.

The companion integration's tests run inside a real Home Assistant test instance:

```bash
pip install pytest-homeassistant-custom-component
cd integration_tests && python -m pytest -q
```

### Where things are

| Change | File |
| --- | --- |
| Home / Work rules | `stimworld/app/context.py` |
| Tasks, streams, order, undo, quick add | `stimworld/app/work.py` |
| Pomodoro and timer | `stimworld/app/timer.py` |
| To-do list sync | `stimworld/app/todo_sync.py` |
| Background loop, notifications, Home Assistant events | `stimworld/app/engine.py` |
| Screens | `stimworld/app/static/app.js`, `app.css` (Material Design 3 tokens and components) |
| Colour schemes (generated: edit the seeds, then `cd scripts/theme && npm install && npm run build`) | `scripts/theme/make-theme.mjs` → `stimworld/app/static/theme.css` |
| Icons (Material Symbols, only the ones used) | `stimworld/app/static/icons.js` |
| Database tables (add migrations at the end, never edit one that has run) | `stimworld/app/db.py` |
| Entities and actions in Home Assistant | `stimworld/integration/stimworld/` |
