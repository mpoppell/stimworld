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
import { SelectionBar } from "../organisms/SelectionBar";
import { Toolbar } from "../organisms/Toolbar";
import { ViewFilter } from "../organisms/ViewFilter";
import { DaySwitch, type Sub } from "../molecules/DaySwitch";
import { full, level } from "../state/access";
import { mondayOf, todayIso } from "../state/dates";
import { inboxTasks } from "../state/inbox";
import { currentTab, TAB_PAGES, tabDirty, tabs } from "../state/tabs";
import { blueprintMode } from "../state/blueprint";
import { useStore } from "../state/store";
import { onBreak } from "../state/timer";
import styles from "./App.module.css";
import { CurrentPage } from "./CurrentPage";

const WITH_TOOLS = ["today", "streams", "week", "month", "list"];

function ViewTabs() {
  const { ui } = useStore();
  const tab = currentTab(), day: Sub = ui.view === "today" ? "day" : ui.view === "month" ? "month" : "week";
  const pickDay = (to: Sub) => {
    const shown = ui.view === "month" ? (ui.month ? `${ui.month}-01` : todayIso()) : ui.day ?? ui.weekStart ?? todayIso();
    const near = mondayOf(shown) === mondayOf(todayIso()) || shown.slice(0, 7) === todayIso().slice(0, 7) && ui.view === "month" ? todayIso() : mondayOf(shown);
    location.hash = to === "week" ? `#/v/calendar/week/${mondayOf(near)}` : to === "month" ? `#/v/calendar/month/${shown.slice(0, 7)}` : `#/v/calendar/day/${near}`;
  };
  const filter = tab.source === "tasks" && tab.type !== "table" && <ViewFilter />;
  const extra = tab.type === "calendar" ? <>{filter}<DaySwitch value={day} onPick={pickDay} /></> : filter;
  return <TabBar tabs={tabs()} current={tab.id} changed={tabDirty} canChange={full()} counts={{ inbox: inboxTasks().length }} extra={extra || undefined} />;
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
        {S && level() !== "nothing" && TAB_PAGES.includes(ui.view) && <div className={styles.tabs}><ViewTabs /></div>}
        {S && level() !== "nothing" && WITH_TOOLS.includes(ui.view) && <Toolbar />}
        <main id="view" className={styles.view} tabIndex={-1}><CurrentPage /></main>
        {S && level() !== "nothing" && <SelectionBar everything={full()} />}
        <FloorMap shown={ui.view === "blueprint" && blueprintMode() === "map"} />
      </div>
      {S && <Sheets />}
      <Dialogs />
    </div>
  );
}
