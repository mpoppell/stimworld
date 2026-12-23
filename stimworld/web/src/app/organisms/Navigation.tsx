/* Navigation (organism)
   For: moving between pages: a side bar, or on a phone a bar along the bottom and a floating +.
   Remember: the phone's bar has Plan instead of Wall, because a phone doesn't hang on a wall. */
import type { MouseEvent } from "react";
import { openPlanner } from "../../old/doors.js";
import { AddButton } from "../atoms/AddButton";
import { PageLink } from "../molecules/PageLink";
import { focusQuick } from "../state/quick";
import { useStore } from "../state/store";
import styles from "./Navigation.module.css";

const page = (view: string, name: string, icon: string) => ({ view, name, icon, href: `#/${view}` });
const MAIN = [page("today", "Today", "today"), page("week", "Week", "view_week"), page("streams", "Streams", "view_kanban"), page("blueprint", "Blueprint", "account_tree")];
const WALL = page("display", "Wall", "fullscreen"), SETTINGS = page("settings", "Settings", "settings");
const VALLEY = { view: "", name: "Valley", icon: "landscape", href: "landfall" };

export function Navigation() {
  const { ui } = useStore();
  const links = (pages: typeof MAIN) => pages.map(({ view, ...link }) => <PageLink key={link.name} {...link} current={ui.view === view} />);
  const plan = (e: MouseEvent) => {
    e.preventDefault();
    if (ui.view !== "today") location.hash = "#/today";
    openPlanner();
  };
  return (
    <>
      <nav className={styles.side} aria-label="Views">
        <div className={styles.add}><AddButton onClick={focusQuick} /></div>
        {links([...MAIN, WALL, VALLEY, SETTINGS])}
      </nav>
      <nav className={styles.bottom} aria-label="Views">
        {links(MAIN)}
        <PageLink name="Plan" icon="schedule" href="#/today" plan onClick={plan} />
        {links([VALLEY, SETTINGS])}
      </nav>
      <div className={styles.float}><AddButton onClick={focusQuick} floating /></div>
    </>
  );
}
