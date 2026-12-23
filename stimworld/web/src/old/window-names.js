// The names the browser tests call. They were global when this was one script.
import { safeHref } from "../app/state/links";
import { S } from "../app/state/store";
import { revealThing } from "./pages/blueprint.js";
import { openConnectEnd } from "./organisms/connect-dialog.js";
import { openOutline } from "./organisms/outline.js";
import { openEventMeeting } from "./organisms/meeting.js";
import { openMeeting } from "./organisms/meeting.js";
import { openPanel } from "./organisms/task-sheet.js";
Object.assign(window, { revealThing, safeHref, openConnectEnd, openOutline, openEventMeeting, openMeeting, openPanel });
Object.defineProperty(window, "S", { get: () => S });
