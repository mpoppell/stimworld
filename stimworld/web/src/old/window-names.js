// The names the browser tests call. They were global when this was one script.
import { safeHref } from "../app/state/links";
import { S } from "../app/state/store";
import { revealThing } from "./pages/blueprint.js";
import { openDialog } from "../app/state/dialogs";
import { openTask, openThing } from "../app/state/sheet";
Object.assign(window, { revealThing, safeHref, openPanel: openTask, openThingPanel: openThing,
  openConnectEnd: (from, choice) => openDialog("connect", { from, choice }),
  openOutline: (kind, id) => openDialog("outline", { from: { kind, id } }),
  openEventMeeting: (event) => openDialog("event", { event }),
  openMeeting: (id) => openDialog("meeting", { id }),
});
Object.defineProperty(window, "S", { get: () => S });
