# Access rules

Step 3 of the plan in the roadmap doc, approved by Pops on 25 December 2026.

## Why

Stimworld will hold more than one person's life (and, after the Wellbeing merge, health information). Each Home Assistant account should see only what it's meant to: Pops and Slippy everything, Em only what's assigned to her, anyone new nothing.

## Rules (Pops's)

- Nothing has an owner. Tasks, places, things and connections belong to no one.
- Each Home Assistant account has a level: **Everything**, **Assigned** (only what's assigned to it) or **Nothing**. Anyone new starts at Nothing.
- An assigned task also shows what it directly touches: the places, things and tasks one connection away.
- Health information never shows through a connection unless it's assigned too.
- Home Assistant itself (the Tasks to-do list, sensors, and Assist reading them) shows **only what anyone may see**: everything except what's marked Health. Home Assistant can't keep entities private between accounts, so nothing private goes there.

## Goals and anti-goals

- Every way in follows the rules: the screens' API, search, the outline, Landfall, files, the Home Assistant entities and the to-do lists. Automatic tests cover each, for each level.
- Anti-goal: anything that looks private but isn't, like a per-account list in Home Assistant that any account can open.
- Not part of this: per-person Assist commands (Stimworld has no voice commands of its own yet), Wellbeing data (the merge brings it, already marked Health), owners.

## Approaches

1. **One gate per request (chosen).** The server works out who's asking once per request, and what they may see. The state is filtered through that, and every route is either open to the level or refused. Assigned accounts use a short list of allowed routes; anything not on it is refused, so a new route is closed to them until it's added on purpose.
2. **Filtering in every query.** Each database read takes the viewer. Precise, but it touches every file and is easy to miss one.
3. **A separate API per level.** Clear, but the routes are written twice and drift.

## The design

**Who's asking.** Home Assistant ingress sends the account's id and name (`X-Remote-User-Id`, `X-Remote-User-Name`, `X-Remote-User-Display-Name`). They're trusted only from ingress. An account appears in Stimworld the first time it opens it.

**The first Everything account.** The account of the person in Settings → presence (`person.pops`) gets Everything when it first opens Stimworld. If Home Assistant has no such person with an account, the first account to open Stimworld gets it. Every other new account starts at Nothing. An Everything account sets the others' levels in Settings → Accounts.

**Assigning.** A task, place or thing can be assigned to one or more accounts (Assigned to, in its sheet). Assigning doesn't change who sees it at the Everything level.

**Health.** A task, place or thing can be marked Health (a switch in its sheet). A Health item shows to Assigned accounts only if it's assigned to them, never through a connection, and never in Home Assistant.

**What each level gets.**

| | Everything | Assigned | Nothing | Home Assistant (shared) |
| --- | --- | --- | --- | --- |
| Tasks | all | assigned (its lists); tasks one connection away show only in its connections, by title and status | none | all but Health |
| Places and things | all | assigned, plus those one connection away from an assigned task | none | all but Health |
| Health items | all | only if assigned | none | none |
| Settings, Accounts, Asana, email, activity, rules, files list | yes | no | no | no |
| Change tasks | all | complete, reopen, markers and planning on its assigned tasks | no | non-Health tasks, as now |
| Undo | its own actions | its own actions | no | no |
| Landfall | all | only its tasks | no | no |

A task one connection away isn't in its lists; it shows in the assigned task's connections by title and status. (Changed while building: in the lists it looked like her own task.)

**Nothing** gets one screen: "You don't have access to Stimworld yet. Ask whoever runs it to give you access in Settings."

**The screens.** The state carries `viewer` (`level`, `name`). Assigned accounts see Today, Week and the valley, without Settings or the parts they can't use. (The Blueprint waits for a read-only thing sheet.) New React components: an Accounts card in Settings, an Assigned to picker and a Health switch in the task and thing sheets, and the no-access page.

**Tests.** `tests/test_access.py` gets a row for each level against each way in, reads and changes. A browser check opens Stimworld as an Assigned account.

## Left to the builder (Claude's calls, which Pops can change)

- Assigned accounts can't create tasks or things in this version.
- Routes not on the Assigned list are refused with 403, and the screen hides them.
- In dev mode (local checks only), a request without an account is treated as an Everything account named Dev.
