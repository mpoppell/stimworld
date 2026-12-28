# Move the rest (roadmap #13)

**Why:** you shouldn't have to drag leftovers around by hand. The day keeps fitting your timed tasks into the time you actually have.

**Decided by Pops (29 Dec 2026)**
- Stimworld moves a missed block by itself.
- Today has a button on each task to move it to tomorrow.

**The design (Claude's proposal, approved)**
- **Missed blocks:** 15 minutes after a block's time, with no Start, it moves to the next free gap after now. Free means no meeting, no other block, and inside work hours for a work task. It's asked again at its new time.
- **Earlier days' leftovers:** at 6:00 each day, unfinished timed tasks from earlier days go into today's first free gaps, in their old order. A work task goes into work hours on a work day. Whatever doesn't fit goes to the next day.
- **"Move the rest" button** on Today does the same at any time, with no 15-minute wait.
- **Untouched:** tasks with no time, tasks assigned to an account, and the task being timed.
- **Shown:** each move is logged as "replanned". A batch is one undo step ("Moved 3 tasks to free time").
- **Tomorrow button:** each task in Focus, Carried over and Today gets "Move to tomorrow". It keeps the task's time of day.

**Approaches considered:** (1) the server does the moving on its minute tick, as the queue already does (picked: works with the app closed, and the phone sees the same plan); (2) the screen re-packs when opened (misses ignored blocks while the app is closed); (3) only a button (Pops chose automatic).

**Claude's calls:** a task placed by hand on a time that has already passed is left for an hour. A block missed twice in a day goes to the next day, so an ignored task doesn't ask all day. Home tasks fit from 8:00 at the earliest. Blocks are placed on 5-minute marks.
