/* Pair (organism)
   For: saying how two tasks are connected, after one is held over the other.
   Remember: for anything else, use Connect, which can also find the other end. */
import { Dialog } from "../molecules/Dialog";
import { PickList } from "../molecules/PickList";
import { pairChoices } from "../state/connect";
import { closeAfter, closeDialog, type DialogProps } from "../state/dialogs";

export function Pair({ item, other }: DialogProps["pair"]) {
  const picks = pairChoices(item, other).map(({ icon, text, run }) => ({ key: text, icon, text, onPick: () => closeAfter(run()) }));
  return <Dialog title="Connect these tasks" onClose={closeDialog}><PickList roomy picks={picks} /></Dialog>;
}
