/** Names the browser tests call from outside. Nothing in Stimworld uses them. */
import type { DayEvent } from "./app/state/agenda";
import { revealThing } from "./app/state/blueprint";
import type { End } from "./app/state/connect";
import { openDialog } from "./app/state/dialogs";
import { safeHref } from "./app/state/links";
import { openTask, openThing } from "./app/state/sheet";
import { S } from "./app/state/store";

Object.assign(window, {
  revealThing, safeHref, openPanel: openTask, openThingPanel: openThing,
  openConnectEnd: (from: End, choice?: string) => openDialog("connect", { from, choice }),
  openOutline: (kind: End["kind"], id: number) => openDialog("outline", { from: { kind, id } }),
  openEventMeeting: (event: DayEvent) => openDialog("event", { event }),
  openMeeting: (id: number) => openDialog("meeting", { id }),
});
Object.defineProperty(window, "S", { get: () => S });
