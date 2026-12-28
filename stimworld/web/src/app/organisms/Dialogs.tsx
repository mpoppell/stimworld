/* Dialogs (organism)
   For: drawing whichever window is open over the page.
   Remember: openDialog in state/dialogs opens one. A new one is named there and drawn here. */
import type { ComponentType } from "react";
import type { DialogName, DialogProps } from "../state/dialogs";
import { useStore } from "../state/store";
import { AddThing } from "./AddThing";
import { AsanaSetup } from "./AsanaSetup";
import { Connect } from "./Connect";
import { Event } from "./Event";
import { GmailSetup } from "./GmailSetup";
import { Meeting } from "./Meeting";
import { Outline } from "./Outline";
import { OutlookOptions } from "./OutlookOptions";
import { Pair } from "./Pair";
import { Palette } from "./Palette";
import { Planner } from "./Planner";
import { Rules } from "./Rules";
import { TableFields } from "./TableFields";
import { UseTemplate } from "./UseTemplate";
import { CellCard } from "./CellCard";
import { TaskCellCard } from "./TaskCellCard";
import { ThingConnect } from "./ThingConnect";
import { When } from "./When";

const WINDOWS: { [Name in DialogName]: ComponentType<DialogProps[Name]> } = {
  palette: Palette, connect: Connect, pair: Pair, when: When, planner: Planner, meeting: Meeting, event: Event, outline: Outline,
  "thing-connect": ThingConnect, "add-thing": AddThing, "gmail-setup": GmailSetup, "asana-setup": AsanaSetup, "outlook-options": OutlookOptions,
  "table-fields": TableFields, rules: Rules, "cell-card": CellCard, "task-card": TaskCellCard,
  "use-template": UseTemplate,
};

export function Dialogs() {
  const { ui } = useStore();
  if (!ui.dialog) return null;
  const Window = WINDOWS[ui.dialog.name as DialogName] as ComponentType<any>;
  return <Window key={ui.dialog.number} {...ui.dialog.props} />;
}
