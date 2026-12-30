# Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Every Stimworld notification goes to the browsers that have joined; the phone gets one only where it's switched on (the task, its stream, Home or Work); answers work from either, and the first clears it everywhere.

**Architecture:** One engine part, `RouterPart` (`app/engine/routing.py`), replaces the body of `notify` and `clear_notification` (every caller already goes through them) and finds browsers in Home Assistant's entity registry (platform `html5`). Answers from a browser arrive as `state_changed` on that browser's event entity and are handed to the same path as a phone's `mobile_app_notification_action`, so Health handles them too.

**Tech Stack:** Python / FastAPI / SQLite, React + TypeScript, Vitest, Playwright, the fake Home Assistant in `tests/conftest.py`.

**Spec:** `docs/superpowers/specs/2026-12-29-notifications-design.md`

## What Home Assistant gives (checked 30 Dec against its current docs)

- The HTML5 Push Notifications integration is added in the UI. Each browser that turns push on gets a **notify entity** (`notify.<browser>`) and an **event entity** (`event.<browser>`, same device), both from platform `html5`.
- Send: `html5.send_message` with `entity_id`, `title`, `message`, `tag`, `actions: [{action, title}]`, `urgency`, `require_interaction`, `data`.
- Take back: `html5.dismiss_message` with `entity_id`, `tag`. (The spec's "replace with a Done note" isn't needed: browsers can be cleared like phones.)
- A click: the event entity's state changes, with attributes `event_type` (`received`, `clicked`, `closed`), `action` (the button's id, if one was pressed) and `tag`.

## Global Constraints

- Every notification goes to every browser that's on. A phone gets it when any is on: the task's "Send to my phone", its main stream, its side (Home or Work, from its contexts), or, with no task, the current Home/Work mode.
- **Until a browser has joined, phones get everything** (as now), so nothing goes quiet on the day this is installed.
- New browsers are on by default. The `notify_pomodoro` / `notify_reminders` switches still turn a kind off everywhere.
- Health tasks are "A task" in every channel. Medicine reminders go to Health's own device list, which can hold browsers too; browsers found later are added to it once, as Pops decided medicine goes to both.
- One notification per target per question: the same tag replaces, never stacks. After the first answer, that tag is taken back everywhere.
- If nothing can receive (no browser and no phone), Settings says so.

## Review Focus

1. A browser that has been removed in Home Assistant but is still on in Stimworld's settings: sending skips it quietly (logged), and the others still get the notification. Test in Task 2.
2. A click on the notification's body (no `action`): nothing happens, and it isn't counted as an answer. Test in Task 3.
3. An event entity's state changing for `received` or `closed`: ignored. Test in Task 3.
4. A task with no streams and both contexts, with the phone on for Work only: the current mode decides. Test in Task 2.
5. Home Assistant refusing `html5.send_message` (the integration was removed): the phone still gets it where it would, and nothing raises. Test in Task 2.

---

### Task 1: Find the browsers, and the new settings

**Files:**
- Create: `stimworld/app/engine/routing.py` (RouterPart; its note)
- Modify: `stimworld/app/engine/__init__.py`, `stimworld/app/work/basics.py` (defaults), `stimworld/app/work/settings.py` (cleaning), `stimworld/app/api/landfall.py` (`/ha/options` adds `browsers`), `stimworld/app/access/viewer.py` (non-Everything accounts get empty browser lists, like `notify_targets`)
- Test: `stimworld/tests/test_routing.py`

**Interfaces:**
- Produces: `RouterPart.browsers(self, fresh: bool = False) -> list[dict]`, each `{"entity_id": "notify.x", "name": str, "event": "event.x" | None}`, from `ws_call({"type": "config/entity_registry/list"})` entries with `platform == "html5"`, pairing notify and event by `device_id`. Kept for 10 minutes; `fresh=True` asks again.
- Settings: `notify_browsers_off: list[str]` (default `[]`), `phone_for: {"home": bool, "work": bool, "streams": list[int]}` (default all off). Cleaned: unknown keys dropped, stream ids that don't exist dropped.
- `/api/ha/options` adds `"browsers": [{"entity_id", "name"}]`.

- [ ] Tests: `test_browsers_come_from_the_html5_entities` (fake registry with an html5 notify + event on one device, a mobile_app notify, an unrelated entity: one browser with its event); `test_browsers_are_kept_then_asked_again` (two calls, one registry read; `fresh=True` reads again); `test_phone_for_is_cleaned` (bad stream id and stray key dropped); `test_ha_options_list_browsers`.
- [ ] Run, fail; build; `python -m pytest -q`; commit "Find browsers; settings for where notifications go".

### Task 2: The router

**Files:** Modify `stimworld/app/engine/events.py` (`notify`, `clear_notification` call the router), `stimworld/app/engine/routing.py`, callers that know their task: `blocks.py` (due and next), `focus.py` (reminder), `events.py` (`notify_ready`), `asking.py` and `pausing.py` (the task when known). Test: `stimworld/tests/test_routing.py`.

**Interfaces:**
- `notify(self, title, message, actions, tag, kind, item_id: int | None = None) -> None` (signature grows `item_id`; callers pass it where they have it).
- `RouterPart.recipients(self, item_id: int | None) -> tuple[list[str], list[str]]`: browsers on (entity ids), phones (notify targets).
- `RouterPart._wants_phone(self, item_id: int | None) -> bool` per Global Constraints.
- Browsers are sent `html5.send_message` with `urgency: "high"`, `require_interaction: true` when there are actions, `data: {"url": panel_path}` when known. Phones as now.
- `clear_notification(tag)` dismisses on every browser (`html5.dismiss_message`) and clears on every phone.
- **Stimworld's own look (Pops, 30 Dec):** at start, `stimworld/icon.png` is copied to Home Assistant's `www/stimworld/` (the add-on maps the config folder), served at `/local/stimworld/icon.png`. Browsers get `icon` and `badge` from there; phones get `notification_icon: "mdi:island"`, `color` from Stimworld's primary colour and `group: "stimworld"` (Android), as well as the existing `channel: "Stimworld"`. Every title starts "Stimworld · ". Tests: `test_browsers_get_stimworld_s_icon`, `test_phones_get_stimworld_s_icon_and_colour`, `test_the_icon_is_put_where_home_assistant_serves_it`.

- [ ] Tests: `test_browsers_always_get_it`; `test_until_a_browser_joins_the_phone_gets_everything`; `test_the_phone_by_task_stream_side_or_mode` (each switch alone sends to the phone; none sends only to browsers); `test_a_browser_switched_off_gets_nothing`; `test_health_tasks_are_a_task_everywhere`; `test_clearing_takes_it_back_everywhere`; `test_a_kind_switched_off_goes_nowhere`; `test_a_gone_browser_or_refused_send_doesnt_stop_the_rest` (Review Focus 1 and 5); `test_both_contexts_follow_the_mode` (Review Focus 4).
- [ ] Run, fail; build; full server tests; commit "Route notifications: browsers always, the phone where switched on".

### Task 3: Answers from a browser

**Files:** Modify `stimworld/app/engine/events.py` (`handle_event`, `notification_action`). Test: `stimworld/tests/test_routing.py`.

**Interfaces:**
- A `state_changed` for a known browser's event entity whose new state has `event_type == "clicked"` and an `action` is handled as `handle_event("mobile_app_notification_action", {"action": action, "tag": tag})`, so Health sees it too.
- After `notification_action` handles a Stimworld action, it clears that notification everywhere: by the event's `tag` when there is one, else the tag it was sent with (the router remembers the last tag per action id).

- [ ] Tests: `test_a_browser_button_answers_like_the_phone` (a time block's Start from a browser starts the timer); `test_the_first_answer_clears_it_everywhere` (phone and browser both cleared); `test_a_click_without_a_button_does_nothing` (Review Focus 2); `test_received_and_closed_are_ignored` (Review Focus 3); `test_a_browser_answer_reaches_health` (a Health dose action via a browser click marks the dose).
- [ ] Run, fail; build; full server tests; commit "Answers from a browser count, and clear everywhere".

### Task 4: Medicine reminders to browsers

**Files:** Modify `stimworld/app/health/wellbeing/engine/delivery.py` (`_send_to`), `stimworld/app/health/` (adding browsers once), `web/src/app/organisms/HealthReminders.tsx` (a Browsers group). Test: `stimworld/tests/test_health_routing.py`.

**Interfaces:**
- In `_send_to`, a target that is a known browser's notify entity gets `html5.send_message` with the words, the tag and the buttons (no "Open Wellbeing to answer" line); clearing sends `html5.dismiss_message`.
- When browsers are first seen, each is added once to the Health devices of the Everything account whose devices hold a phone (remembered in kv `health_browsers_added`).

- [ ] Tests: `test_a_dose_goes_to_a_browser_with_its_buttons`; `test_clearing_a_dose_takes_it_off_the_browser`; `test_a_new_browser_is_added_to_health_once`.
- [ ] Run, fail; build; full server tests; web checks; commit "Medicine reminders reach browsers too".

### Task 5: Settings and the task switch

**Files:** Modify `web/src/app/organisms/NotificationsCard.tsx` (+css, gallery), `web/src/app/organisms/TaskMore.tsx` (+ gallery), `stimworld/app/work/items.py` and `basics.py` (`phone` in a task's extra), `web/src/app/state/types.ts`. Test: `browser_tests/test_notifications.py` (`COVERS = {"NotificationsCard", "TaskMore", "HealthReminders"}`), `stimworld/tests/test_routing.py`.

**Interfaces:**
- Item field `phone: bool` (read from `extra.phone`, set with `{"phone": true}` on the item update).
- NotificationsCard: **Browsers** (each on or off; with none: "No browsers yet. In Home Assistant, add HTML5 Push Notifications, then turn on push in your profile in each browser" with links to `/config/integrations/dashboard/add?domain=html5` and `/profile`), **Phones** (as now), **Also send to my phone for** (Home, Work, and each stream), and a line when nothing can receive.
- TaskMore: a "Send to my phone" switch.

- [ ] Tests: server `test_a_tasks_phone_switch_is_kept`; browser `test_the_card_lists_browsers_and_phone_choices` (fake options with one browser: switch it off and pick Work; settings saved), `test_no_browsers_says_how_to_add_one`, `test_a_task_can_go_to_the_phone`.
- [ ] Run, fail; build; full checks; commit "Settings and a task switch for where notifications go".

### Task 6: Check, compare and open the pull request

- [ ] Every check; compare.py for `settings settings-open settings-more task-more`; pictures to Pops; version 0.77.0, changelog with the two Home Assistant steps (add the integration; turn on push in each browser's profile); pull request; merge after Pops's OK; install; check the log.
