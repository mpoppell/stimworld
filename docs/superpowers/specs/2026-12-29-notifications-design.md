# Notifications: browser first, phone by choice

## Why
Pops wants Stimworld's notifications where he's working (his browser) rather than buzzing his phone, with the phone kept for the things he chooses. With time blocks asking Start / Skip, and Focus tasks soon going into the Schedule, there will be more of them.

## Decided by Pops (29 Dec 2026)
- **Every Stimworld notification goes to the browser.**
- **The phone only where it's switched on:** for the task, its stream, or Home or Work. Streams and Home/Work are switched in Settings for now.
- **Medicine reminders go to both phone and browser.**
- **Browser notifications now, working even when Stimworld's page is closed**, so through Home Assistant's own browser push (HTML5 Push Notifications), with as little change in Home Assistant as possible.
- **Stimworld routes the messages**: one router decides who gets what, hands it to each channel, and takes answers back from any of them.

## Goals
- One place in Stimworld that decides where each notification goes.
- Start, Skip, Wait, Go on and the rest work from the browser or the phone; the first answer counts.
- Adding a channel later (another device type) changes only the router's channel list.

## Non-goals
- Stimworld's own web push, service worker or keys (Home Assistant's integration does this).
- Notifications for other accounts than the notify targets' owner (unchanged: Assigned accounts' tasks don't start the queue).
- Changing what Home Assistant's own phone app shows beyond the target choice.

## Anti-goals
- **A notification that reaches nobody without anyone knowing.** If no browser has joined and the phone is switched off for it, Settings and the in-page banner say so.
- **Health names on a shared screen**: Health tasks stay "A task" in every channel, as now.
- **Duplicate buzzing for one question**: one notification per target per question, replaced (same tag) rather than stacked.

## Constraints
- Home Assistant must have the HTML5 Push Notifications integration added (UI, once) and push turned on in each browser's profile at its https address. Stimworld can't do these steps; it explains them and links to them.
- Browser push needs a valid https address and works only while the browser itself runs.
- Phone targets are notify.mobile_app_*; browser targets are the HTML5 integration's notify targets.
- Answers arrive as mobile_app_notification_action (phone) and html5_notification.clicked (browser) events.

## Approaches
(1) **Home Assistant's browser push as the browser channel, behind a router in Stimworld**: picked; works with the page closed; Home Assistant's change is adding one integration and a switch per browser. (2) The open Stimworld page shows notifications itself: no Home Assistant change, but nothing arrives with the page closed; Pops wants browser notifications now. (3) Stimworld's own web push: the button answers would need a signed-in path back through Home Assistant's add-on address, which expires when its pages are closed; doesn't work in the phone apps.

## The design
### Router (server)
- `notify(...)` calls become `route(message)`: a message has a kind (block, timer, reminder, meeting, pause), an optional task, title, text, actions and tag.
- Recipients: every **browser** target, always; each **phone** target when the message's task has "Send to my phone" on, or its primary stream does, or the side (Home / Work) of the task, or, with no task, the current Home/Work mode, does.
- Channels: `phone` (notify.mobile_app_*) and `browser` (HTML5 targets). Each sends with the same title, text, actions and tag; each knows how to clear (phone: clear_notification by tag; browser: a replacement with the same tag saying it's done, as the HTML5 integration can't take a notification back).
- Answers: html5_notification.clicked is handled exactly like mobile_app_notification_action; after an answer the router clears that tag everywhere.
- The existing notify_pomodoro / notify_reminders switches stay as they are (kinds on or off everywhere).

### Settings (screen)
- Settings → Notifications: **Browsers** (the HTML5 targets, each on/off; empty state explains adding HTML5 Push Notifications and turning on push in your Home Assistant profile, with links), **Phones** (the mobile app targets), and **Also send to my phone for:** Home, Work, and a list of streams.
- Each task: a "Send to my phone" switch in its More section (kept in the task's extra data).
- Targets are found automatically from Home Assistant's notify services and sorted into browsers and phones by integration.

### Medicine
- Health's "Where reminders go" lists browsers as well as phones, and Pops's browsers are added there alongside the phone.

## Left to the builder
- The exact message shape and where the router lives (a small engine part).
- Wording in the empty states.
- How targets are discovered (services list, cached, refreshed with the existing Home Assistant reads).

## Checks
Server tests: routing rules (browser always; phone by task, stream, side, mode; neither when off; Health via its own list), both answer events, clear-everywhere after an answer, Health tasks named "A task" in every channel, settings saved per account with access rows. Integration-style test with the fake Home Assistant for an html5_notification.clicked answer. Browser check for the Settings card and the task switch.
