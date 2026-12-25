# Connections, next: medicines, waiting, Assigned accounts, phones

Builds on [Connections for everything](2026-12-22-connections-design.md), whose non-goals included medicines (until the Wellbeing merge) and waiting on a thing or meeting being cleared by hand. Pops chose all four parts on 25 December 2026.

## Decisions (Pops's)

- **Medicines are a kind of end**, not plain things: a task, thing, meeting or To get list can connect to a medicine. Ticking a medicine off a To get list (a pharmacy trip) **only ticks it off**; refills are logged in Health.
- **Waiting on a thing clears itself** once you have it.
- **Waiting on a meeting: Stimworld asks when the meeting ends** whether the waiting task can go ahead.
- **Assigned accounts see the Blueprint, read-only, showing only what their tasks touch**: the places and things connected to their assigned tasks, and the rooms those are in.
- **Assigned accounts can add tasks.** A task one adds shows to **everyone who can see what it's connected to**, and to whoever added it.
- **Connect search, the connections outline and To get lists work well on a phone.**

## How it works

### Medicines in connections

- A new end kind, `medicine`, is a medicine in the health log (its id there). Its name and supply come from Health.
- Connect search offers medicines, by name, alongside tasks, things and meetings, but **only to Everything accounts**. For anyone else a medicine end doesn't exist: it isn't searched, shown in the outline or listed on a task, even a task assigned to them. This keeps the standing rule that Health shows only to Everything accounts.
- A medicine can be on a To get list. Ticking it off only ticks it.
- Health's refill and new-script tasks (taking over, 0.40.0) are connected to their medicine when they're made.
- In the outline, a medicine opens its sheet in Health.
- Medicines can be connected before taking over. Their ids stay the same through copying and after.

### Waiting clears itself

- A task waiting on a **thing** stops waiting once the thing is no longer on the wish list (you got it, or ticked it on a To get list, which marks it owned). If the thing goes back on the wish list, the task waits again. As with tasks, waiting you set by hand stays.
- A task waiting on a **meeting**: when the meeting ends, Stimworld asks on the phone and in Today: "<Meeting> has ended. Can <task> go ahead?" with **Ready** and **Still waiting**. Ready clears the waiting; Still waiting asks again after the next meeting (for a recurring meeting) or leaves it waiting (a one-off). A meeting with no time on the calendar is never asked about; it's cleared by hand as now.

### Assigned accounts

- **Blueprint, read-only:** the Blueprint page opens for Assigned accounts and shows only the places and things their tasks touch, plus the rooms or areas containing them. Things open read-only. Nothing Health shows.
- **Adding tasks:** Assigned accounts can add a task and connect it, but only to what they can see. The new task is assigned to whoever added it. It's also visible to every account that can see something it's directly connected to. Anything connected to it that a viewer couldn't otherwise see stays hidden from them.
- Their routes stay on the allow-list in `access/doors.py`, each with a row in the access tests.

### On a phone

- Connect search takes the full screen on a phone, with the search box at the top and results as large rows.
- The outline opens one level at a time with large rows, and its breadcrumbs collapse to a back button.
- To get lists have full-width rows with big tick boxes.
- These are checked in the browser at phone and desktop sizes. Pictures go to Pops before release.

## Approaches considered

- **Medicines as things linked to Health** (a thing per medicine): simpler for connections, but two copies of each medicine to keep in step, and things show to Assigned accounts. **A medicine end** keeps one copy and one privacy rule (chosen).
- **Meeting waits clear at the end, no question:** less to tap, but a meeting doesn't always settle what a task waits on. Pops chose to be asked.

## My calls (Claude's, for Pops to check)

- Ticking a thing off a To get list marks it owned, so a task waiting on it clears.
- "Still waiting" on a one-off meeting leaves the task waiting, with no more questions.
- `connections.py` (18.5 KB) is split into a folder of small files first, with no change in behaviour, since medicines would take it over the 20 KB limit.

## Not part of this

Projects (still ignored), and redesigning the Blueprint table for phones.
