# Add here, and a tidier planning view

Pops, 30 December 2026. Short design, approved in chat ("Yes").

## Why

Pops wants to put a task straight into a place (Focus, today, a day, a stream, a time) without dragging, whether it's new or one he already has. And the planning view wastes space: nothing should be bigger than it needs to be.

## Add here

One small **+** (an icon button, nothing more) in each place where adding makes sense. Tapping it opens a box just big enough to type in, right there. As you type it lists up to six open tasks whose title matches, that aren't already in that place, and last "New task "…"". Enter adds the highlighted one (new, when none is highlighted); arrows move; Escape or tapping away closes it. It stays open for the next one, as the Week's Add does now.

| Where | Existing task | New task |
| --- | --- | --- |
| Today: Focus | into Focus (and its next free gap) | made for today, into Focus |
| Today: Also today | planned for today | made for today |
| Week: each day; Month: each day; a Week day's Planned | moved to that day | made on that day |
| Board: each stream | joins that stream | made in that stream |
| Schedule, Hours: tap an empty time or a free gap | given that time | made on that day at that time |
| Schedule, List: + at the end, with a time to choose (next free time first) | given that time | made at that time |

Not on Carried over, Done today, Coming up this week (they follow from dates), Inbox, Table, Health or the Valley.

The + replaces the Week's and Month's "Add" and the Board's "+" (which used to fill the top box). In Hours, a tap on the hours opens the box at that time; with a task picked while planning, the tap still places it.

## Planning view

1. The Schedule and the lists sit side by side, each no wider than it needs (Schedule as wide as it is now, lists up to about 720 px); spare width stays at the right edge, not between them. Under 840 px wide, the lists go under the Schedule.
2. The planning controls go on one row with the Day | Plan switch: the hint, Fill the gaps and Clear the plan. No separate header row.
3. Hours: a meeting takes the full width when no task sits beside it, and a task does when no meeting does; the "Meetings / Your tasks" labels go.
4. A planned block's ✕ shows on hover or when the block is focused (always on touch screens).
5. While planning, list rows show only their drag handle; their other buttons show on hover or focus (always on touch screens).

## Approaches

1. **One AddHere component, using the drop zones' own moves (picked).** Existing tasks go in through `dropInto` (the same code as dragging), new ones through quick-add on the right day, then the zone's move. One look and one behaviour everywhere.
2. A search dialog opened from each place. More room, but a pop-up for a one-line job.
3. Extend the top Add box with a target. Keeps one box, but far from where you're looking.

## Left to the builder

Exact spacing, the match order (titles starting with the text first), gallery examples.
