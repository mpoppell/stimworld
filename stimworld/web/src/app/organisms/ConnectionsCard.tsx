/* ConnectionsCard (organism)
   For: every app Stimworld works with at the top of Settings: how it's doing, and the next thing to do about it.
   Remember: the words are in state/connections. This only says what each button does. */
import { Button } from "../atoms/Button";
import { AppRow } from "../molecules/AppRow";
import { Card } from "../molecules/Card";
import { act } from "../state/api";
import { type AppConnection, connections } from "../state/connections";
import { openDialog } from "../state/dialogs";
import { cardId, haOptions, phoneName, saveSettings, showCard } from "../state/settings";
import { useStore } from "../state/store";

function NextStep({ app: { id, standing } }: { app: AppConnection }) {
  if (id === "phone") {
    const phone = haOptions().notify[0];
    if (standing === "ok") return <Button kind="text" onClick={() => act("POST", "api/notify-test", undefined, "Sent a test notification")}>Send a test</Button>;
    return phone ? <Button kind="tonal" onClick={() => saveSettings({ notify_targets: [phone] }, "Notifications go to your phone now")}>Use {phoneName(phone)}</Button> : null;
  }
  if (id === "lists") return <Button kind="text" onClick={() => showCard("streams")}>Manage</Button>;
  if (id === "outlook") return <Button kind="text" onClick={() => openDialog("outlook-options", {})}>Options</Button>;
  if (id === "gmail") {
    if (standing === "off") return <Button kind="filled" onClick={() => openDialog("gmail-setup", {})}>Set up</Button>;
    if (standing === "bad") return <Button kind="tonal" onClick={() => openDialog("gmail-setup", { at: 3 })}>Fix</Button>;
    return <Button kind="text" onClick={() => showCard("email")}>Settings</Button>;
  }
  if (standing === "off") return <Button kind="filled" onClick={() => openDialog("asana-setup", {})}>Set up</Button>;
  if (standing === "half") return <Button kind="tonal" onClick={() => openDialog("asana-setup", { at: 2 })}>Choose what comes in</Button>;
  return <Button kind="text" onClick={() => showCard("asana")}>Fine-tune</Button>;
}

export function ConnectionsCard() {
  useStore();
  return <Card id={cardId("connections")} title="Connections"><ul>{connections().map((app) => <AppRow key={app.id} app={app}><NextStep app={app} /></AppRow>)}</ul></Card>;
}
