# Stimworld takes over from Wellbeing

Part 4 of [Moving Wellbeing into Stimworld](2026-12-25-wellbeing-merge-design.md), as Pops agreed it on 25 December 2026.

## Why

Health in Stimworld shows Pops's real data, but it's a copy: anything changed in Stimworld would be overwritten by the next copy. So logging a dose, refilling, editing a medicine, answering the check-in and getting reminders all still happen in Wellbeing. Taking over moves all of that into Stimworld in one step, so there's one app for it.

## Decisions (Pops's)

- **One step, after a week of matching.** Reminders don't run in both apps at once, because that would mean two notifications for every dose. Instead, the side-by-side check (Stimworld 0.37.0) has to match Wellbeing's planned doses for a week. Then a single takeover moves sending, answering and editing to Stimworld, and Wellbeing stops.
- **Doses, refills and scripts leave Home Assistant's "Health" to-do list.** Every account can read that list and it names the medicines. Refill and new-script reminders become Health tasks in Stimworld, seen only by Everything accounts and never synced to Home Assistant. Doses are ticked off in Health, on the Health card, or from the phone notification. The list is removed.
- **Phone reminders and announcements stay as they are,** including the medicine's name in announcements.
- **The Awake switch stays,** under its name, until part 5 moves it to Stimworld's integration.
- **The Outdoors card** already comes from Stimworld (0.39.0), under its old name too.

## Approaches considered

1. **Hand over, then switch off later (chosen).** Wellbeing gets a "handed over" state: it stops planning, sending and answering reminders and clears its to-do items, while its screens stay readable and its Awake switch keeps working. Stimworld runs Wellbeing's logic, already copied in, on `health.db`, with real sending. Part 5 removes Wellbeing afterwards. Easy to undo during the first days: hand back, and Wellbeing carries on from Stimworld's data.
2. **Take over and remove Wellbeing at once.** Fewer steps, but the Awake switch disappears until Stimworld's integration provides it, which would break the Wake up automation and the Sleep as Android script for a while, and there's no way back.
3. **Stimworld edits through Wellbeing until switch-off.** Every change would go through two apps, and reminders would still come from Wellbeing. More moving parts for no gain.

## How it works

**The takeover button.** In Settings → Health. It's ready once the side-by-side check has seven days in a row with no differences. Before that it says how many days are left, and taking over anyway asks Pops to confirm. Pressing it:

1. copies Wellbeing's data one last time,
2. tells Wellbeing it has handed over (a new key-protected call; Wellbeing confirms),
3. stops the 10-minute copy, and from then on `health.db` is Stimworld's own,
4. starts Stimworld's reminders.

If step 2 fails, nothing changes and Settings says why. **Hand back** (available for 14 days) does the reverse: Wellbeing takes `health.db` back through the same export, now pointing the other way, and starts again.

**Reminders.** Wellbeing's engine in `health/wellbeing/` runs in Stimworld's loop with a Home Assistant connection, so the reminders and their timing are Wellbeing's own. Phone answers to notifications sent before the takeover still work: they carry Wellbeing's action names, which Stimworld now listens for. Tapping a notification opens Health in Stimworld.

**Editing.** Every Health action in Stimworld that now says "use Wellbeing for now" works: log, skip and snooze a dose, refill, edit a medicine's supply, schedule and reminders, answer the check-in, edit nights, and add and change medical records. Health settings (quiet hours, nagging, check-in times, sleep goal) go in Settings → Health as folding cards.

**Out of Home Assistant.** Health tasks for refills and scripts sit in Stimworld's Home list, marked Health, so they never reach Home Assistant's to-do lists or overview. Wellbeing's to-do items are removed by Wellbeing when it hands over.

**The Health card** gets a Log button for the next dose.

**Assist.** Stimworld's integration answers "log my medicine", "I've taken my <medicine>" and "what's my next dose". Replies are short and name the medicine only when asked. The Assist account must be one Stimworld gives Everything; any other account gets "I can't do that from here."

**Privacy.** Every new route is for Everything accounts only and is added to `stimworld/tests/test_access_levels.py`. Nothing Health goes into Home Assistant's entities, to-do lists or built-in notifications.

## My calls (Claude's, for Pops to check)

- "A week" means seven days in a row with no differences, and taking over sooner asks to confirm.
- Hand back, for the first 14 days, as the way to undo it.
- A Log button on the Health card, and the Assist phrases above.

## Left to the builder

The order of the work, the names of routes and files, and how the handed-over state looks in Wellbeing's screens.

## Not part of this

Removing Wellbeing and moving the Awake switch (part 5), and any new Health features.
