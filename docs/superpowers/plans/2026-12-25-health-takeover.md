# Health Takeover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One button moves Pops's health log, reminders and editing from Wellbeing to Stimworld, with a way back for 14 days.

**Architecture:** Wellbeing gains a "handed over" state, in which it stops planning, sending and answering and refuses edits. Stimworld keeps an owner file. Once it owns `health.db`, it runs Wellbeing's copied engine (`app/health/wellbeing/`) with a real Home Assistant connection, opens Health's write routes, and turns refill and script reminders into Health tasks.

**Tech Stack:** Stimworld (FastAPI, SQLite, React 19.3), Wellbeing (FastAPI, vanilla JS), both apps' Home Assistant integrations.

**Spec:** `docs/superpowers/specs/2026-12-25-health-takeover-design.md`

## Global Constraints

- Ready after **two days in a row** with no side-by-side differences. Earlier takes a confirmation.
- Hand back is offered for **14 days** after taking over.
- Every new Stimworld route is for Everything accounts only. Each gets a row in `stimworld/tests/test_access_levels.py`, and none is added to `ASSIGNED`.
- Nothing Health goes into Home Assistant entities, to-do lists, built-in notifications or events. Phone notifications and spoken announcements stay as Wellbeing sends them, including the medicine's name.
- Server files under 20 KB, aim for 12, each starting with its note. Components follow AGENTS.md (three files, theme colours, gallery).
- Wellbeing's version lives in three places: `config.yaml`, `app/__init__.py` and the integration's `manifest.json`.
- Nothing changes on Pops's Home Assistant until he presses Take over.

## Review Focus

1. **Wellbeing doesn't confirm the handover** (it's off, restarting or out of date): Stimworld must stay as it was, keep copying, and say why. Test in Task 2.
2. **A phone notification answered after the takeover** (Wellbeing's action name, reminder id from before): Stimworld records it once, and Wellbeing ignores it. Tests in Tasks 1 and 3.
3. **A Health edit while Wellbeing still owns the data:** refused with 409 and "Health takes over from Wellbeing in Settings → Health", never written and then overwritten by the next copy. Test in Task 4.
4. **Hand back after edits in Stimworld:** Wellbeing gets everything logged since the takeover, and Stimworld goes back to copying. Tests in Tasks 1 and 2.
5. **Stimworld restarts after the takeover:** reminders carry on from `health.db`, and the 10-minute copy doesn't start again. Test in Task 3.

---

### Task 1: Wellbeing hands over and takes back (Wellbeing 0.38.0)

**Files:**
- Create: `wellbeing_tracker/app/handover.py`, `wellbeing_tracker/tests/test_handover.py`
- Modify: `wellbeing_tracker/app/export.py` (add `import_person`), `main.py`/`api.py` (routes and refusals), `engine/running.py` (`tick` and `handle_event` stop while handed over), `engine/todos.py` (`clear_todos`), `static/app.js` (banner), the three version files, `CHANGELOG.md`

**Interfaces:**
- Produces: `POST /api/integration/handover {"user_id"}` → `{"handed_over": true, "at": iso}`. `POST /api/integration/takeback {"user_id", "data": <export_person shape>}` → `{"handed_over": false}`. Both use the integration key. `GET /api/state` gains `"handed_over": {"to": "Stimworld", "at": iso} | null`.
- `Handover(data_dir).state() -> dict | None`, `.hand_over(user_id) -> dict`, `.take_back() -> None` (file `handover.json`).
- `import_person(conn, user_id: str, data: dict) -> dict[str, int]`: replaces that user's rows in every table `export_person` writes, keeping other users, and returns the counts.

- [ ] Write the tests first:
  - `test_handing_over_stops_reminders`: after handover, `tick()` plans and sends nothing.
  - `test_answers_from_the_phone_are_ignored_once_handed_over`: a `WELLBEING_TAKEN_<id>` event changes nothing.
  - `test_handing_over_clears_wellbeing_todo_items`: `todo.remove_item` is called for each item Wellbeing created.
  - `test_edits_are_refused_once_handed_over`: POST `/api/checkin` returns 409 with detail "Your health log is in Stimworld now".
  - `test_awake_switch_calls_still_work`: `/api/integration/wake` returns 200.
  - `test_taking_back_imports_stimworld_data_and_restarts`: the round trip of `export_person` then `import_person` gives equal exports, with the HA-MCP Server user's rows untouched.
  - `test_handover_needs_the_key`: 401 without it.
- [ ] Run `python -m pytest -q tests/test_handover.py`. Expected: fails (no module).
- [ ] Implement it. While handed over, `tick` returns at its start. `handle_event` returns for notification actions but still handles `input_boolean` toggles: those are Home Assistant's, not Health. Refused routes: every user-facing write route (checkin, trackers, schedule, supply, refill, medical, doses, entries, nights, reminder settings).
- [ ] Run the whole Wellbeing suite. Expected: all pass. Commit.

### Task 2: Stimworld's owner file and the takeover steps

**Files:**
- Create: `stimworld/app/health/owner.py`, `stimworld/app/health/export.py` (copied from Wellbeing's `export_person`, note added), `stimworld/app/api/health.py` routes, `stimworld/tests/test_health_owner.py`
- Modify: `health/copy.py` (`refresh` does nothing when Stimworld owns the data), `engine/health.py`

**Interfaces:**
- `Owner(data_dir, clock)`: `.state() -> {"owner": "wellbeing" | "stimworld", "since": iso | None}`, `.ready(compare_status) -> {"ready": bool, "matched_days": int}` (counts the newest days in a row with `differences == []` and `compared > 0`), `async .take_over(copy: HealthCopy, user_id) -> dict`, `async .hand_back(copy: HealthCopy, user_id) -> dict`, `.can_hand_back() -> bool` (within 14 days).
- `HealthCopy.handover(user_id)` and `HealthCopy.takeback(user_id, data)` call Task 1's routes.
- Routes (Everything only): `GET /api/health/owner` → `{state, ready, can_hand_back}`; `POST /api/health/takeover {"confirm_early": bool}`; `POST /api/health/handback`.

- [ ] Write the tests first:
  - `test_ready_after_two_matched_days`
  - `test_a_day_with_differences_starts_the_count_again`
  - `test_takeover_copies_then_hands_over_then_owns`
  - `test_takeover_changes_nothing_when_wellbeing_does_not_confirm`
  - `test_early_takeover_needs_confirming` (400 without `confirm_early`)
  - `test_copying_stops_once_stimworld_owns_it`
  - `test_hand_back_sends_everything_and_copies_again`
  - `test_hand_back_ends_after_14_days`
  - plus rows in `test_access_levels.py` for the three routes.
- [ ] Watch them fail, implement, watch them pass, run the whole suite, commit.

### Task 3: Stimworld sends the reminders

**Files:**
- Create: `stimworld/app/health/runner.py`, `stimworld/tests/test_health_runner.py`
- Modify: `engine/health.py` (start and stop the runner, forward events), `engine/running.py` (call `health_tick` each tick), `engine/events.py` (forward `mobile_app_notification_action` and `state_changed` events)

**Interfaces:**
- `HealthRunner(path, ha, tz, panel_path, clock)`: holds `Engine(Database(path), HaForHealth(ha), tz, panel_path=f"{panel_path}#/health", clock=clock)`, plus `async .tick()` and `async .handle_event(event_type, data)`.
- `HaForHealth(ha)` passes `call_service`, `get_states` and `get_history` through, and makes `fire_event` and `get_todo_items` do nothing, so no Health events reach Home Assistant and no to-do lists are read.
- The engine's `run_todos` path is replaced by Task 5. Here, `_supply_todos` and `_dose_todos` are made no-ops in the runner's Engine subclass.
- `Engine.health_runner: HealthRunner | None` exists only while Stimworld owns the data. Created at start-up when `Owner.state().owner == "stimworld"`, and on takeover.

- [ ] Write the tests first, with a pretend Home Assistant that records calls:
  - `test_a_due_dose_sends_the_same_notification_wellbeing_would`: `notify.mobile_app_*` call with Wellbeing's title, message and action names.
  - `test_a_phone_answer_with_wellbeings_action_name_is_logged_once`
  - `test_tapping_opens_health_in_stimworld`
  - `test_no_health_events_or_todo_calls_reach_home_assistant`
  - `test_reminders_carry_on_after_a_restart`
  - `test_nothing_is_sent_while_wellbeing_owns_the_data`
- [ ] Fail, implement, pass, suite, commit.

### Task 4: Health edits in Stimworld

**Files:**
- Create: `stimworld/app/health/edits.py` (one function per action, each over the runner's Engine), `stimworld/app/api/health_edits.py`, `stimworld/tests/test_health_edits.py`
- Modify: `web/src/app/state/health.ts` (`healthAct(path, body)` via `act()`), `pages/Health.tsx` and `MedicineSheet` (call it instead of `SOON` when `S.health.owner === "stimworld"`), `health/view.py` (adds `owner`)

**Interfaces:**
- Routes (Everything only, 409 with "Health takes over from Wellbeing in Settings → Health" while Wellbeing owns it):
  - `POST /api/health/doses/{id} {"verb": "taken" | "skipped" | "snooze"}`
  - `POST /api/health/medicines/{id}/log {"quantity"?}`
  - `POST /api/health/medicines/{id}/refill {"count"?}`
  - `PUT /api/health/medicines/{id}` (name and details)
  - `PUT /api/health/medicines/{id}/schedule` and `/supply`
  - `POST /api/health/checkin {"key", "chosen": [...]}`
  - `PUT` and `DELETE /api/health/nights/{night}`
  - `POST`, `PUT` and `DELETE /api/health/records[/{id}]`
- Each calls the matching Wellbeing engine method or Wellbeing route body (`answer_dose`, `medication_logged`, `refill`, `save_schedule`, `save_supply`, `save_checkin` with `checkin_logged`, `set_night`, `remove_night`, `medical.create`, `update` and `delete`), then `changed("health")`.

- [ ] Tests first: one per route that it writes and the view shows it; the 409 while Wellbeing owns it; access rows. Browser test `browser_tests/test_health.py` (COVERS `Health`, `MedicineSheet`): log a dose on Today and see it taken.
- [ ] Fail, implement, pass, `npm run check`, `npm test`, `npm run build`, affected browser checks, commit.

### Task 5: Refill and script reminders become Health tasks

**Files:**
- Create: `stimworld/app/health/tasks.py`, `stimworld/tests/test_health_tasks.py`
- Modify: `engine/health.py` (after each runner tick), `db.py` (new last migration: table `health_tasks(tracker_id, kind, item_id)`)

**Interfaces:**
- `sync_health_tasks(engine, supply: list[dict]) -> None`. For each medicine whose supply status is `low` or `out`, a task "Refill {name}". For `script`, a task "See your doctor for a new {name} script". These are Wellbeing's `TODO_TITLES`, made in the Home stream with `health = 1` and due on the run-out or script-by date. A task closes itself when the need goes, and a task Pops ticks off isn't made again until the need comes back.

- [ ] Tests first:
  - `test_running_low_makes_a_health_task`
  - `test_the_task_closes_when_refilled`
  - `test_health_tasks_never_reach_home_assistant`: the overview and to-do sync leave them out.
  - `test_assigned_accounts_never_see_them`
- [ ] Fail, implement, pass, suite, commit.

### Task 6: Health settings in Settings

**Files:**
- Create: organisms `HealthSettings` (folding cards: Quiet hours, Repeat reminders, Check-in times, Sleep goal) with `.module.css` and `.gallery.tsx`; route `PUT /api/health/settings`
- Modify: `pages/Settings.tsx`, `health/view.py` (adds `settings`: `person_settings(...)`)

**Interfaces:** `PUT /api/health/settings {partial person settings}` → `engine.save_person`, normalised by Wellbeing's `normalise_person_settings`. Same owner rule as Task 4.

- [ ] Tests first: a server test for saving and refusing; a gallery example; access row. Fail, implement, pass, checks, commit.

### Task 7: Takeover in Settings → Health

**Files:**
- Modify: `organisms/HealthCard.tsx` (and its gallery), `state/health.ts` (`takeoverText(owner)` with a test)

Shows:
- Before ready: "1 of 2 matched days. Take over early" (asks to confirm).
- When ready: a filled **Take over from Wellbeing** button.
- After: "Stimworld has your health log since {date}", and **Hand back to Wellbeing** while `can_hand_back`.
- Errors: Wellbeing's reason, word for word.

- [ ] Tests first (`takeoverText` cases), gallery examples for the four states, fail, implement, pass, checks, commit.

### Task 8: Log from the Health card, and Assist

**Files:**
- Modify: integration `card.py` (`POST /api/stimworld/health_card/log`), `frontend/stimworld-health-card.js` (Log button on the next dose), integration `api.py`, new integration `intent.py` registering two intents with `intent.async_register`, each with a `description` and `slot_schema` so Home Assistant's Assist API offers them to Pops's GPT assistant as tools, and app routes `POST /api/integration/health/log {"user_id"}` and `GET /api/integration/health/next {"user_id"}`

**Interfaces:**
- Intents:
  - `StimworldLogMedicine` (optional slot `medicine`): logs the next due dose, or the named one. The reply is "Logged." or "Logged your {medicine}." only when one was named.
  - `StimworldNextDose`: "Your next dose is at 9pm." Says the name only when asked "which medicine".
  - The account is `intent_obj.context.user_id`. Not Everything: "I can't do that from here."
- Descriptions (what the assistant reads): "Log that the user has taken their medicine. Give the medicine's name only if the user said it." and "Say when the user's next medicine dose is due." No fixed sentences: the GPT assistant chooses the tool.

- [ ] Tests first: integration tests for the view, the button's call and each intent, including another account; app tests for both routes (Everything only). Fail, implement, pass, commit.

### Task 9: Release

- [ ] Wellbeing 0.38.0 first: tests, PR, merge, release, install with a backup.
- [ ] Then Stimworld 0.40.0, integration 0.6.0: all checks, full browser run (`full` label), PR, merge, release, install.
- [ ] Check the logs. Tell Pops the Take over button is ready, and that Home Assistant needs a restart for the integration.
