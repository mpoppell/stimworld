/** Starts Stimworld. The screens are moving from old/ into app/ a part at a time, so for now each moved part has its own root. */
import { createRoot } from "react-dom/client";
import "@static/icons.js";
import "@static/theme.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "@static/app.css";
import "./styles/drag.css";
import { App } from "./app/pages/App";
import { Toast } from "./app/molecules/Toast";
import { hideToast, useToast } from "./app/state/toast";
import { undo as takeBack } from "./app/state/undo";
import "./old/window-names.js";
import "./old/main.js";

function CurrentToast() {
  const { text, shown, error, undo, action } = useToast();
  const [button, run] = undo ? ["Undo", takeBack] : action ?? [];
  return <Toast text={text} shown={shown} error={error} button={button} onButton={() => { hideToast(); run?.(); }} />;
}

createRoot(document.getElementById("root")!).render(<App />);
createRoot(document.getElementById("toast")!).render(<CurrentToast />);
