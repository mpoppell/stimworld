/* Safety (molecule)
   For: what to show instead of an empty screen when a fault in the code stops the page drawing.
   Remember: it goes round everything, once, in main.tsx. A change that failed isn't a fault: act() says why. */
import { Component, type ReactNode } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import styles from "./Safety.module.css";

export class Safety extends Component<{ children?: ReactNode; /** Show the message anyway, for the gallery. */ failed?: boolean }, { failed: boolean }> {
  state = { failed: Boolean(this.props.failed) };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.fault} role="alert">
        <h2>Stimworld couldn't draw this page</h2>
        <Help>Anything already saved is safe. Reloading usually fixes it.</Help>
        <Button kind="filled" onClick={() => location.reload()}>Reload</Button>
      </div>
    );
  }
}
