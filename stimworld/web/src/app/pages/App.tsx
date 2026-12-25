/* App (page)
   For: the whole window: the bars around every page, and the page itself.
   Remember: the wall shows only its page. Anything on every page belongs here, and nothing else does. */
import { useLayoutEffect } from "react";
import { AppBar } from "../organisms/AppBar";
import { Dialogs } from "../organisms/Dialogs";
import { FloorMap } from "../organisms/FloorMap";
import { Navigation } from "../organisms/Navigation";
import { Sheets } from "../organisms/Sheets";
import { Toolbar } from "../organisms/Toolbar";
import { level } from "../state/access";
import { blueprintMode } from "../state/blueprint";
import { useStore } from "../state/store";
import { onBreak } from "../state/timer";
import styles from "./App.module.css";
import { CurrentPage } from "./CurrentPage";

const WITH_TOOLS = ["today", "streams", "week"];

export function App() {
  const { S, ui } = useStore();
  const wall = ui.view === "display";
  useLayoutEffect(() => {  // the colours follow what's showing
    if (S) document.documentElement.dataset.context = onBreak() ? "break" : S.context.context;
  });
  return (
    <div className={`${styles.app} ${wall ? styles.wall : ""}`}>
      {!wall && <Navigation />}
      <div className={styles.main}>
        {S && !wall && <AppBar />}
        {S && level() !== "nothing" && WITH_TOOLS.includes(ui.view) && <Toolbar />}
        <main id="view" className={styles.view} tabIndex={-1}><CurrentPage /></main>
        <FloorMap shown={ui.view === "blueprint" && blueprintMode() === "map"} />
      </div>
      {S && <Sheets />}
      <Dialogs />
    </div>
  );
}
