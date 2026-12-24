/* ValleyToast (panel)
   For: showing the short message at the bottom, and its undo.
   Remember: to say something, call toast() from world/toast. */
import { useValley } from "../world/changes";
import { hideToast, TOAST } from "../world/toast";
import { EDIT } from "../world/view";
import { Panel } from "../atoms/Panel";
import styles from "./ValleyToast.module.css";

export function ValleyToast() {
  useValley();
  const { on, text, undo, label } = TOAST;
  return ( // it's always there, so screen readers hear what changes in it
    <Panel id="toast" role="status" className={`${styles.toast} ${EDIT.cityOn ? styles.raised : ""}`} hidden={!on}>
      <span>{text}</span>
      {undo && <button key={text} type="button" onClick={() => { undo(); hideToast(); }}>{label}</button>}
    </Panel>
  );
}
