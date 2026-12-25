# Stimworld for Home Assistant

Home and work tasks in one place, inside Home Assistant:

- a **Home / Work / Both** switch that follows your working hours and where you are
- **streams** of related work, with drag-and-drop planning
- a **pomodoro timer** with phone notifications
- two-way sync with your **Home Assistant to-do lists**, **starred Gmail** and the **Asana** tasks that matter this week

Material Design 3, light and dark. See [docs/PLAN.md](docs/PLAN.md) for the decisions made and what's next.

## Contents

- [Install](#install)
- [Setting up](#setting-up)
  - [Phone notifications](#phone-notifications)
  - [Home Assistant to-do lists](#home-assistant-to-do-lists)
  - [Gmail](#gmail)
  - [Asana](#asana)
  - [Outlook](#outlook)
  - [Home and Work](#home-and-work)
- [If something isn't working](#if-something-isnt-working)
- [Using Stimworld](#using-stimworld)
- [Releasing a new version](#releasing-a-new-version)
- [Development](#development)

## Install

1. In Home Assistant, go to **Settings → Apps → App store**.
2. Open the **⋮** menu, choose **Repositories**, and add `https://github.com/mpoppell/stimworld`.
3. Find **Stimworld** in the store and install it. Turn on **Show in sidebar** and **Auto update**, then **Start** it.
4. Home Assistant shows a notification that Stimworld's integration is ready. **Restart Home Assistant**, then go to **Settings → Devices & services → Add integration → Stimworld**. It's one click: nothing to type. This adds Stimworld's entities, its Home tasks and Work tasks to-do lists (for Assist), and its actions for automations.
5. Open **Stimworld** in the sidebar.

## Setting up

The first time you open Stimworld, **Today** shows a **Get Stimworld set up** checklist. Each item has a **Set up** button that walks you through it, and ticks itself off when it's done. Hide the checklist whenever you like; everything is also in **Settings → Connections**, which shows what's connected and what needs attention.

### Phone notifications

Stimworld tells your phone when a pomodoro round or break ends, and when a task reminder is due. It uses the Home Assistant Companion app.

1. Install the Home Assistant Companion app on your phone and sign in.
2. In Stimworld: **Settings → Connections → Phone notifications → Use *your phone***.
3. Press **Send a test** to check it arrives.

### Home Assistant to-do lists

Out of the box, the **Shopping** stream is kept in step with `todo.shopping_list`, and **Homelab** with `todo.haos_list`: add, rename, tick off or delete on either side.

To link another stream to another list: **Settings → Streams**, then choose the list next to the stream.

### Gmail

Star an email in Gmail and it becomes a task. Tick the task off and the email is unstarred and archived; restore the task and it's starred again. Only the subject, sender, date and a link come across, never the email itself.

Stimworld connects through a small script that runs in your own Google account. There's no password, and nothing in Home Assistant is opened to the internet. It takes about 5 minutes:

1. In Stimworld: **Settings → Connections → Gmail → Set up**.
2. **Copy the script.** Press **Copy script**. (If your browser blocks copying, the script is shown selected: press Ctrl+C or ⌘C.)
3. **Paste it into Google.** Press **Open Google Apps Script**, signed in to the Gmail account you want. Select everything in the editor, paste the script over it, rename the project to **Stimworld**, and save.
4. **Publish it.** Click **Deploy → New deployment**, click the gear next to *Select type* and choose **Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then **Deploy**.
   - Click **Authorise access** and pick your account.
   - Google says it hasn't verified the app, because it's your own script. Click **Advanced → Go to Stimworld (unsafe) → Allow**.
5. **Connect.** Copy the **Web app URL** (it ends in `/exec`), paste it into Stimworld and press **Connect**. Stimworld checks it straight away and tells you how many starred emails it found.

"Who has access: Anyone" only lets Stimworld reach the script. The script ignores any request without the key Stimworld wrote into it, and that key is unique to your Home Assistant.

Afterwards, in **Settings → Email** you can choose which stream starred email goes to (Life admin by default) and whether completing a task archives the email.

*Prefer an app password?* Make one at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) (2-Step Verification must be on), then put **gmail_address** and **gmail_app_password** in Home Assistant under **Settings → Apps → Stimworld → Configuration** and restart Stimworld. If both are set, the script is used.

### Asana

Stimworld brings in a **slice** of the tasks assigned to you, the ones you'd look at this week, not all of them. Nothing comes in until you've seen what would.

1. In Stimworld: **Settings → Connections → Asana → Set up**.
2. **Make a token.** Press **Open Asana's developer console**, click **Create new token**, call it **Stimworld**, tick the agreement, click **Create token**, then **Copy**. (Asana only shows it once.)
3. **Paste it** into Stimworld and press **Connect**. Stimworld checks it with Asana and reads the tasks assigned to you.
4. **Your fields.** Tick the fields you use to decide what to work on: as many as you like, for example Priority Score, Urgency and Statuses. Stimworld suggests the likeliest from your own data.
   - **Order matters.** The first field sorts your tasks, the next settles ties, and so on; then the most recently changed, then the due date. Drag a field by its handle (or use the arrows) to reorder it.
   - **How each one sorts.** Numbers: *Higher first* or *Lower first*. Dropdowns and multi-selects: *In Asana's order* (the top option first) or *Reversed*. Or *Don't sort by it* and use the field only to choose what comes in.
   - **What each one brings in.** Numbers: *Always bring in at least* (or *at most*). Dropdowns and multi-selects: press **Choose values** and set each value to *Always*, *Maybe* or *Never*, and whether it shows as a marker (Waiting, In progress…). Each value of a multi-select counts on its own, so "Active" matches a task marked "Active, Waiting on collaborator".
   - **Change it over time.** **Add a field** at the bottom, untick one to stop using it without losing its settings, or press × to remove it.
5. **What comes in.** An open task comes in when any of these is true:
   - one of your fields brings it in (*Always*, or the number is past your limit)
   - it changed recently
   - it's due soon
   - it's tagged `stimworld` in Asana

   Or choose **All my open tasks** to bring in everything that's open (your fields still set the order, and *Never* still leaves tasks out), up to the most you allow.

   *Never* always wins, so a Backlog task stays out even with a high score. The count and the top tasks update as you change things, and there's a limit (150) so a loose rule can't flood your lists.
6. **Bring them in.** Choose the stream they go to (Projects by default) and press **Bring them in**.

What happens next:

- Completing or restoring a task here does the same in Asana.
- Ticking a subtask in a task's sheet ticks it off in Asana.
- Changes in Asana come in within 5 minutes.
- Deleting an Asana task here only hides it here.
- A task that drops out of your slice leaves your lists quietly.

Fine-tune any time in **Settings → Asana**, for example:
- scores that make a task High or Critical
- Statuses that set markers (such as Blocked showing as Waiting)
- projects that go to their own streams
- extra fields to show on tasks

To stop, press **Disconnect Asana**.

*Prefer Home Assistant's app configuration?* Put the token in **asana_token** under **Settings → Apps → Stimworld → Configuration** and restart Stimworld instead of steps 2 and 3.

### Calendars

Your calendar events show on **Today**, in time order, above your tasks.

1. In Stimworld: **Settings → Calendars**.
2. For each Home Assistant calendar choose **Home**, **Work** or **Off**. Wrk (Work) and Pops (Home) are on from the start.

On Today, the **Schedule** shows:
- all-day events on one line at the top (long ones say when they end);
- timed events in order, with past ones faded, the one happening now highlighted, and a red line at the current time;
- tasks due at a time today, in their place among the events (open one by clicking it);
- a **Join** button when an event has a Teams, Google Meet, Zoom or Webex link.

Next to the date, Stimworld says what's on now or next ("Next: Activations Meeting at 6:08 pm (in 59 min)"). Timed events follow Home and Work like tasks do: Work calendars show in Work and Both. All-day events show in every view, coloured Home or Work.

Stimworld reads only each event's title, times, location and meeting link, every 5 minutes, and keeps them in memory. It never reads or stores descriptions (often full attendee lists).

### Outlook

Work Microsoft 365 accounts usually block the simple routes, so this depends on what your IT allows. **Settings → Connections → Outlook → Options** lists them:

- **Microsoft 365 connector for Claude.** If IT lets you connect it, Claude can check your flagged email on a schedule and send it to Stimworld. It can't unflag emails.
- **A Microsoft Graph app approved by IT.** This gives the same two-way behaviour as Gmail.
- **Power Automate premium.** A flow sends flagged email to Home Assistant's `stimworld.import_email` action.

Whichever route you use, flagged emails arrive through the `stimworld.import_email` action: `id` (so an email is never added twice), `subject`, `sender`, `received`, `link`, and `flagged` (false takes the task off your lists).

### Home and Work

Auto mode, by default:

- **Work** at your work zone, at any time
- **Both** when you're home 9 to 5 on weekdays
- **Work** when you're elsewhere during those hours
- **Home** in the evenings, at weekends and on public holidays

Check or change it in **Settings → Home and Work**: your working days and hours, which person or device shows where you are, your work zone, your public holidays calendar, and what working from home shows.

## If something isn't working

| What you see | What to do |
| --- | --- |
| Gmail: "Your Gmail script has a different key" | You pasted an older copy of the script. Copy it again in Stimworld, paste it over the old one, then **Deploy → Manage deployments → edit → Version: New version → Deploy**. The address stays the same. |
| Gmail: "Google asked for a sign-in" | The deployment isn't open to Stimworld. Edit the deployment and set **Who has access: Anyone**. |
| Gmail: "hasn't given your script permission" | In the script editor, pick **authorize** in the menu next to **Run**, press **Run** and allow access. (On an older copy of the script, pick **doPost** instead.) |
| Gmail: "stopped with an error" | Google's own message follows. Copy the script from Stimworld again, paste it over the old one and deploy a new version. |
| Gmail: "address wasn't found" | Copy the URL again from **Deploy → Manage deployments**. It ends in `/exec`. |
| Asana: "refused the token" | The token was revoked or mistyped. Make a new one and paste it in **Settings → Connections → Asana**. |
| Asana: too many or too few tasks | **Settings → Asana**: change the Statuses, minimum score or days, and watch the count before saving. |
| A to-do list shows an error | Check the list still exists in Home Assistant (**Settings → Devices & services → Entities**, search `todo.`), then link it again in **Settings → Streams**. |
| No notification on your phone | **Settings → Connections → Phone notifications → Send a test**. If nothing arrives, check the Companion app's notification permission. |
| Home Assistant asks to restart after an update | Only when Stimworld's integration changed. Restart once. |

Anything else: **Settings → More → Recent activity** shows what Stimworld has done, and the app's **Log** tab in Home Assistant shows what went wrong.

## Using Stimworld

- **Asana subtasks, dependencies and notes.** Your Asana subtasks come in under their parents, Asana dependencies become dependencies here, and fields like Notes / Next Steps show in the open task. Completing, subtasks, dependencies and Notes / Next Steps go back to Asana too.

- **Plan the day.** Your meetings, the free gaps between them, and tasks dragged into them by their estimates (yours, or Asana's Estimated time or Effort). Ctrl+K finds or does anything.

- **Connected tasks.** Subtasks, dependencies (Waiting until the other is done, then a "Ready to start" notice), what a task leads to (another task or a calendar event, which plans it before the day) and linked tasks. Connect from a task's **Connect** button, by dragging one task onto another and holding, or with `> name` in the add box. **Show the map** draws the web around a task.

- **Chores from appliances.** Automations can add a task when the dishwasher or washer finishes (`stimworld.add_task` with a `key` and `remind_in`) and tick it off when the next cycle starts (`stimworld.complete_task`). See DOCS.md.

- **Detail when you want it.** Filters and order sit behind **Filter and sort**, an open task keeps its reminder, link, Asana fields and history under **More details**, and each Settings card opens from a one-line summary.

- **Week.** Plan the week by dragging tasks onto days, with each day's meetings beside them, an **Any day** column for this week, and **Not planned yet** underneath. Switch between **Work days** (the Work view's default) and **All week**, and click a day's name to open just that day with its full schedule. Keyboard: 1 Today, 2 Week, 3 Streams, 4 Settings.

- **Open the original.** Tasks from Asana, Gmail, Outlook or a Home Assistant to-do list, and any task with a link, have an open button on their row (the arrow in a box). It goes straight to the task, email or list.

Everything about day-to-day use is in [stimworld/DOCS.md](stimworld/DOCS.md), which is also the app's **Documentation** tab in Home Assistant. It covers adding tasks (`#stream`, `!`, `tomorrow`), dragging between lists, the pomodoro, the wall view, keyboard shortcuts, and the entities and actions for automations.

## Releasing a new version

1. Bump `version` in `stimworld/config.yaml` and `__version__` in `stimworld/app/__init__.py`. Bump `version` in `stimworld/integration/stimworld/manifest.json` only when the integration itself changed: a new integration version makes Home Assistant ask for a restart.
2. Add a `## <version>` entry to `stimworld/CHANGELOG.md`.
3. Push to `master`. GitHub Actions runs the tests, then builds images for amd64 and aarch64 and publishes them to GitHub Container Registry. Home Assistant offers the update once the store refreshes. A version that's already published is never replaced by a push, so changes without a new version number wait for the next release.

The tests fail if the version numbers differ or the changelog entry is missing.

The first time the images are published, make the `amd64-stimworld` and `aarch64-stimworld` packages public under your GitHub profile → **Packages**, so Home Assistant can download them.

## Development

```bash
cd stimworld
pip install -r requirements.txt pytest
python -m pytest
STIMWORLD_DEV=1 STIMWORLD_DATA_DIR=./devdata python -m app.main   # http://localhost:8099
```

The React components in `stimworld/web` need [Node.js 22](https://nodejs.org) or newer. The app serves what they build, so build once before starting it, and again after a change:

```bash
cd stimworld/web
npm ci
npm run build   # for the gallery alone, npm run dev shows edits straight away at http://localhost:5173/gallery.html
npm run check   # types, the component rules, and whether the component map is up to date
```

Every component is on show at `http://localhost:8099/gallery`. [AGENTS.md](AGENTS.md) has the rules for components, and [docs/COMPONENTS.md](docs/COMPONENTS.md) lists each one.

In dev mode the app accepts requests from anywhere and has no Home Assistant connection. Inside Home Assistant it only accepts requests through ingress, plus the companion integration's, which carry their own key.

The companion integration's tests run inside a real Home Assistant test instance:

```bash
pip install pytest-homeassistant-custom-component
cd integration_tests && python -m pytest -q
```

### Where things are

| Change | File |
| --- | --- |
| Home / Work rules | `stimworld/app/context.py` |
| Tasks, streams, order, undo, quick add | `stimworld/app/work/`: `streams.py`, `items.py`, `progress.py`, `history.py` (log and undo), `quick.py`, `views.py` (what screens get), `settings.py`, `basics.py` |
| Pomodoro and timer | `stimworld/app/timer.py` |
| To-do list sync | `stimworld/app/todo_sync.py` |
| Gmail (app password over IMAP, or the Apps Script bridge) and Outlook intake | `stimworld/app/gmail.py`, `gmail_bridge.py`, `email_sync.py` |
| Asana (API, feed, slice, suggestions) | `stimworld/app/asana.py` (the API), and `stimworld/app/asana_sync/`: `reading.py`, `choosing.py`, `applying.py`, `upsert.py`, `writing.py` (back to Asana), `config.py` (rules), `fields.py`, `status.py` |
| Background loop, notifications, Home Assistant events, setup checklist | `stimworld/app/engine/`: `running.py`, `events.py`, `presence.py` (Home or Work), `focus.py` (timer and reminders), `syncing.py`, `tasks.py`, `linking.py` (connections) |
| Places and things (the Blueprint) | `stimworld/app/register/`: `things.py`, `ties.py`, `fields.py`, `views.py`, `rows.py`, `importing.py`, `basics.py` |
| The screens' API, one file per area | `stimworld/app/api/`: `tasks.py`, `blueprint.py`, `settings.py`, `asana.py`, `landfall.py`, `access.py` |
| Who sees what: accounts' levels, assigning, the Health mark, and the routes each level may use | `stimworld/app/access/`: `accounts.py`, `viewer.py`, `doors.py`; on screen, `stimworld/web/src/app/state/access.ts` |
| Health: the log in `health.db` (a copy of Wellbeing's until you take over), what the Health page shows, taking over and handing back, reminders, changes, Health tasks, and what Home Assistant may ask (card, Assist) | `stimworld/app/health/` (`view.py`, `owner.py`, `runner.py`, `edits.py`, `tasks.py`, `from_ha.py`; Wellbeing's own logic in `health/wellbeing/`); on screen, the Health page and Settings → Health |
| Screens: React components, their styles beside them (Material Design 3) | `stimworld/web/src/app/`, listed in [docs/COMPONENTS.md](docs/COMPONENTS.md) |
| The Landfall valley: 3D models and panels, as React components | `stimworld/web/src/valley/`, listed in [docs/COMPONENTS.md](docs/COMPONENTS.md). `npm run build:single` in `stimworld/web` makes it one file, `single/landfall.html`, for a Claude artifact |
| Colour schemes (generated: edit the seeds, then `cd scripts/theme && npm install && npm run build`) | `scripts/theme/make-theme.mjs` → `stimworld/app/static/theme.css` |
| Icons (Material Symbols, only the ones used) | `stimworld/app/static/icons.js` |
| Database tables (add migrations at the end, never edit one that has run) | `stimworld/app/db.py` |
| Entities and actions in Home Assistant | `stimworld/integration/stimworld/` |
