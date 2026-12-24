# Moving Wellbeing into Stimworld

Step 4 of the plan in the roadmap doc. Agreed with Pops on 25 December 2026.

## Why

One app for home, work and health, under one set of access rules. Wellbeing (0.36.x) is about Stimworld's size: a 335 KB server, 17 tables, reminders with escalation, doses, supplies, sleep and wake, check-ins, water, good things, its own Home Assistant integration and two dashboard cards.

## Decisions

- **Only Pops's log moves.** Wellbeing has two people: Pops, and "HA-MCP Server", the account the Home Assistant tools sign in as. Its test log stays behind. Nothing in Stimworld needs an owner.
- **Moved, not rewritten.** Wellbeing's code becomes `stimworld/app/health/`, split into small files as it comes (the engine was split in Wellbeing 0.36.1 first). Everything from it is marked Health.
- **Nothing about medicines stays in Home Assistant.** Home Assistant shows every entity to every account, so the dose buttons, supply, script-due, next-dose, mood and reminder entities go. They're replaced by:
  - a **Stimworld Health card** on the dashboard: a small Stimworld page shown inside it, with one-tap Log dose, supply left and next dose. Stimworld checks who's looking, so other accounts see nothing.
  - **phone reminders**, unchanged: sent only to Pops's phone, with their buttons.
  - an **Assist command to log a dose**, for Pops's GPT assistant. Home Assistant says who's speaking; Stimworld logs only for that account. The spoken answer is short by default ("Logged, 2 left") and names the medicine only when asked, because a speaker in a shared room is heard by anyone nearby.
- **The Awake switch stays** in Home Assistant (`switch.wellbeing_pops_awake`), under its name: it names no medicine, and the Wake up automation and a Sleep as Android script use it.
- **No Home Assistant built-in notifications** for health. Wellbeing's sidebar notifications go to the phone or Stimworld's inbox instead.

## The parts

1. Split Wellbeing's engine into small files, with no change in behaviour (Wellbeing 0.36.1, done).
2. A one-time move of Pops's data into Stimworld: a key-protected export in Wellbeing, a one-time import in Stimworld with a backup first. Reminders stay off in Stimworld; Wellbeing keeps running.
3. A review of Wellbeing's screens with Pops, then the Health area as React components, and the Health card for the dashboard.
4. Reminders on in Stimworld beside Wellbeing's for a week, with tests that compare every reminder. The Assist command.
5. Wellbeing switched off: its entities removed (the Awake switch moved to Stimworld's integration under the same name), the dashboard cards replaced by the Health card.

Each part is released when its checks pass. Wellbeing keeps reminding until part 5.

## Not part of this

New health features. Other people's logs.
