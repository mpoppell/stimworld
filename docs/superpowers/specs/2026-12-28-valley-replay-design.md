# Weekly review as a Landfall replay

Roadmap #9 ("Weekly review page with capacity"), reshaped by Pops: the review is a time-lapse of the week replayed in the Landfall valley, approved 28 Dec 2026 ("Run with it").

## Intent
Make looking back over a week something worth sitting through: watch the week happen in your own town, then see the summary. What you come away knowing: how the week went (done, where the time went, what slipped). Town growth is layered on once it has been recorded.

## What you see
- **Replay** in the valley picks a week (this week by default; step back to earlier ones). Seven day-and-night cycles, about 10 s a day. Pause, scrub a timeline marked with the days, 1×/2×/4×.
- Each finished task rises as a marker at its stream's plot on its own bank (work on the work bank, home on the home bank) at the hour it was finished; markers stay for the rest of the replay. A district glows while you were in focus there. Tasks that slipped show as a fading marker at the end of their planned day. The supplies counter ticks up.
- Builds recorded in the valley show as a short note at the hour they happened (from this release on).
- At the end: a card with tasks done (by stream), hours logged against capacity, what carried over (plan it next week, send to the Inbox, or drop it) and next week's planned load against capacity, per day.

## Rules
- Capacity is hours a day, one number per weekday, in Stimworld Settings. Default 7.6 Monday to Friday, 0 at weekends.
- Logged time comes from timed entries (pomodoros and timers). Planned load comes from planned tasks' estimates.
- Slips: from this release, a change of a task's planned day is recorded with its old and new day. A move to a later day after the planned day ended counts as a slip at the end of that day; an open task still planned on a day that has ended also counts. Weeks before this release only show the second kind.
- Supplies per day come from the existing ledger (app/game.py).

## Privacy
- Everything accounts see their whole week. Assigned accounts see only tasks they can see (Viewer.visible); everything else, including supplies and builds, is shown as for the rest of the valley (filter_game's rules).
- Doses never appear (as the valley's task list leaves them out). The route is added to ASSIGNED on purpose, with rows in test_access_levels.

## Approaches
1. **Replay in the valley, data from one server route (chosen).** One `GET /api/game/replay?week=` gives the week's events, days and summary; the valley plays them over its own scene with its lighting.
2. A separate review page with the replay as a video-like canvas: duplicates the valley; rejected.
3. Replaying the stored history of every change client-side: needs history that isn't kept; rejected.

## Left to the builder
Marker look (from the palette), exact timing curve, where the Replay button sits.
