# Wellbeing Switch-off Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One button in Settings → Health backs up and removes Wellbeing, keeps the Awake switch under its name, and swaps Wellbeing's dashboard cards for the Health card.

**Architecture:** The app answers the Awake switch through new key-protected routes over Wellbeing's copied engine. Stimworld's integration gains the Awake switch (Wellbeing's code), its settings form, and a `switch_off_wellbeing` action that does everything on the Home Assistant side. The app's button calls that action and records that Wellbeing is off.

**Tech Stack:** Stimworld app (FastAPI), Stimworld integration (Home Assistant custom component, `pytest-homeassistant-custom-component`), React screens.

**Spec:** `docs/superpowers/specs/2026-12-25-wellbeing-switch-off-design.md`

## Global Constraints

- Available only once Stimworld owns the log; the confirmation says Hand back ends.
- The backup comes first; if it fails nothing changes.
- The Awake switch keeps entity id `switch.wellbeing_pops_awake` (generally: each Wellbeing Awake switch's own entity id).
- The app gets no Supervisor permissions; app management happens in the integration.
- New app routes: integration key only, answer only for the person in health.db, 409 until Stimworld owns the log.

## Review Focus

1. **The backup fails** (disk full, Supervisor busy): nothing else happens, and the reason is shown. Test in Task 3.
2. **Wellbeing isn't installed any more** (removed by hand): the switch-off still moves what it can and reports done. Test in Task 3.
3. **A dashboard kept in YAML:** left alone, and named in the result so Pops can change it. Test in Task 3.
4. **Home Assistant restarts after the switch-off:** the Awake switch comes back with its last state and signals. Test in Task 2.
5. **The phone's "Stop tracking" answer** for back-to-sleep reaches the switch in Stimworld. Test in Task 2.

---

### Task 1: The app answers the Awake switch
Routes `GET /api/integration/health/people`, `POST /api/integration/health/wake`, `/asleep`, `/wake_source` in `health/from_ha.py`, calling the runner engine's `mark_awake`, `back_to_sleep` and `set_wake_source`. People: `{user_id: {"name", "delivery": {"devices"}}}`. Tests in `tests/test_health_card.py`.

### Task 2: The Awake switch in Stimworld's integration
Copy `wake.py` and `switch.py` from Wellbeing 0.38.0 into `integration/stimworld/` (renamed `awake.py` and `switch.py`, split under 20 KB if needed), using Stimworld's API client and the entry option `awake: {user_id: {"entity_id", "name", "settings"}}`. Its settings form becomes a step of Stimworld's options flow. Copy Wellbeing's `test_awake.py` and `test_back_to_sleep.py`, adapted.

### Task 3: `stimworld.switch_off_wellbeing`
`integration/stimworld/switch_off.py`: backup (AddonManager), move the awake settings and entity ids, remove Wellbeing's config entry, reload, rewrite dashboards, remove resources, uninstall, delete `custom_components/wellbeing_tracker`. Returns `{"done": [...], "dashboards": [...], "left_alone": [...]}`, or raises with the failed step. Tests with Wellbeing's entry, entities and two dashboards set up in the test Home Assistant.

### Task 4: The button
`POST /api/health/switch-off` (Everything only, owned only): calls the action through Home Assistant with its response, then writes `wellbeing_off` in the owner file. `HealthCard` shows the button with a confirmation, and after it hides the copy and Hand back. Tests: server route (ha stand-in), access row, `takeoverText` case.

### Task 5: Release
Stimworld 0.41.0, integration 0.7.0. Install. Pops presses the button when he's ready.
