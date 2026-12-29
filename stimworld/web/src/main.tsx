/** Starts Stimworld. */
import { createRoot } from "react-dom/client";
import "@static/icons.js";
import "@static/theme.css";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/drag.css";
import { App } from "./app/pages/App";
import { Safety } from "./app/molecules/Safety";
import { Toast } from "./app/molecules/Toast";
import { start } from "./app/state/start";
import { hideToast, useToast } from "./app/state/toast";
import { undo as takeBack } from "./app/state/undo";
import "./for-tests";

function CurrentToast() {
  const { text, shown, error, undo, action } = useToast();
  const [button, run] = undo ? ["Undo", takeBack] : action ?? [];
  return <Toast text={text} shown={shown} error={error} button={button} onButton={() => { hideToast(); run?.(); }} />;
}

createRoot(document.getElementById("root")!).render(<Safety><App /></Safety>);
createRoot(document.getElementById("toast")!).render(<CurrentToast />);
start();
