/* App (page)
   For: the whole window: the bars around every page, and the page itself.
   Remember: the wall shows only its page. Anything on every page belongs here, and nothing else does. */
import { useLayoutEffect } from "react";
import { AppBar } from "../organisms/AppBar";
import { Dialogs } from "../organisms/Dialogs";
import { FloorMap } from "../organisms/FloorMap";
import { Navigation } from "../organisms/Navigation";
import { Sheets } from "../organisms/Sheets";
import { TabBar } from "../organisms/TabBar";
import { Toolbar } from "../organisms/Toolbar";
import { ViewFilter } from "../organisms/ViewFilter";
import { DaySwitch } from "../molecules/DaySwitch";
import { full, level } from "../state/access";
import { mondayOf, todayIso } from "../state/dates";
import { currentTab, tabDirty, tabs } from "../state/tabs";
import { blueprintMode } from "../state/blueprint";
import { useStore } from "../state/store";
import { onBreak } from "../state/timer";
import styles from "./App.module.css";
import { CurrentPage } from "./CurrentPage";

const WITH_TOOLS = ["today", "streams", "week", "list"];
/** The pages a tab shows, and so the pages with the tab row. */
export const TAB_PAGES = ["today", "week", "streams", "list", "blueprint"];

function ViewTabs() {
  const { ui } = useStore();
  const tab = currentTab(), day = ui.view === "today" || ui.weekDay ? "day" : "week";
  const pickDay = (to: "day" | "week") => {
    const shown = ui.weekDay ?? ui.weekStart ?? todayIso(), thisWeek = mondayOf(shown) === mondayOf(todayIso());
    location.hash = to === "week" ? `#/v/calendar/week/${mondayOf(shown)}` : `#/v/calendar/day/${thisWeek ? todayIso() : mondayOf(shown)}`;
  };
  const filter = tab.source === "tasks" && tab.type !== "table" && <ViewFilter />;
  const extra = tab.type === "calendar" ? <>{filter}<DaySwitch value={day} onPick={pickDay} /></> : filter;
  return <TabBar tabs={tabs()} current={tab.id} changed={tabDirty} canChange={full()} extra={extra || undefined} />;
}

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
        <main id="view" className={styles.view} tabIndex={-1}>{S && level() !== "nothing" && TAB_PAGES.includes(ui.view) && <ViewTabs />}<CurrentPage /></main>
        <FloorMap shown={ui.view === "blueprint" && blueprintMode() === "map"} />
      </div>
      {S && <Sheets />}
      <Dialogs />
    </div>
  );
}
