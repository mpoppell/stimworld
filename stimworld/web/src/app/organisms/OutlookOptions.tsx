/* OutlookOptions (organism)
   For: the ways Outlook could be connected, which depend on what a workplace allows.
   Remember: none of them is built into Stimworld. Flagged emails come in through the stimworld.import_email action. */
import { Help } from "../atoms/Help";
import { Dialog } from "../molecules/Dialog";
import { HowTo } from "../molecules/HowTo";
import { closeDialog } from "../state/dialogs";

export function OutlookOptions() {
  return (
    <Dialog title="Outlook" phone="full" onClose={closeDialog}>
      <p>Work Microsoft 365 usually blocks the simple routes, so this depends on what your IT allows.</p>
      <HowTo steps={[
        <><b>Microsoft 365 connector for Claude.</b> If IT lets you connect it, Claude can check your flagged email on a schedule and send it to Stimworld. It can't unflag emails.</>,
        <><b>Ask IT for a Microsoft Graph app.</b> Gives the same two-way behaviour as Gmail.</>,
        <><b>Power Automate premium.</b> A flow can send flagged email to Home Assistant's stimworld.import_email action.</>,
      ]} />
      <Help>Ask Claude to set up whichever is possible.</Help>
    </Dialog>
  );
}
