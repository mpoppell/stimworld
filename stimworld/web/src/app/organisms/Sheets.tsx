/* Sheets (organism)
   For: drawing the open task, or place or thing, at the side of the page.
   Remember: openTask and openThing in state/sheet choose which. One that's been removed closes by itself. */
import { useEffect } from "react";
import { full } from "../state/access";
import { changed, useStore } from "../state/store";
import { thingById } from "../state/things";
import { TaskSheet } from "./TaskSheet";
import { ThingSheet } from "./ThingSheet";

export function Sheets() {
  const { S, ui } = useStore();
  const task = ui.openId ? S.items.find((i) => i.id === ui.openId) : undefined, thing = task ? undefined : thingById(ui.openThingId);
  const gone = !task && !thing && Boolean(ui.openId || ui.openThingId);
  useEffect(() => {
    if (!gone) return;
    ui.openId = ui.openThingId = null;
    changed();
  }, [gone, ui]);
  if (task) return <TaskSheet item={task} />;
  return thing ? <ThingSheet thing={thing} readOnly={!full()} /> : null;
}
