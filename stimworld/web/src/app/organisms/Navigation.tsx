/* Navigation (organism)
   For: moving between pages: a side bar, or on a phone a bar along the bottom and a floating +.
   Remember: the phone's bar has Plan instead of Wall, because a phone doesn't hang on a wall. An Assigned account gets only its pages, and no +. Health shows once its data is there (Everything accounts only). On a phone one Today item stands for Today and Week, which switch at the top of each. */
import type { MouseEvent } from "react";
import { openPlanner } from "../state/dialogs";
import { AddButton } from "../atoms/AddButton";
import { full, level, pageFor } from "../state/access";
import { PageLink } from "../molecules/PageLink";
import { focusQuick } from "../state/quick";
import { useStore } from "../state/store";
import styles from "./Navigation.module.css";

const page = (view: string, name: string, icon: string) => ({ view, name, icon, href: `#/${view}` });
const MAIN = [page("today", "Today", "today"), page("week", "Week", "view_week"), page("streams", "Streams", "view_kanban"), page("blueprint", "Blueprint", "account_tree")];
const WALL = page("display", "Wall", "fullscreen"), SETTINGS = page("settings", "Settings", "settings"), HEALTH = page("health", "Health", "favorite");
const VALLEY = { view: "", name: "Valley", icon: "landscape", href: "landfall" };

export function Navigation() {
  const { S, ui } = useStore();
  if (level() === "nothing") return null;
  const all = full(), allowed = (pages: typeof MAIN) => pages.filter((p) => all || !p.view || pageFor(p.view) === p.view);
  const links = (pages: typeof MAIN) => allowed(pages).map(({ view, ...link }) => <PageLink key={link.name} {...link} current={ui.view === view} />);
  const plan = (e: MouseEvent) => {
    e.preventDefault();
    if (ui.view !== "today") location.hash = "#/today";
    openPlanner();
  };
  return (
    <>
      <nav className={styles.side} aria-label="Views">
        {all && <div className={styles.add}><AddButton onClick={focusQuick} /></div>}
        {links([...MAIN, ...(S?.health ? [HEALTH] : []), WALL, VALLEY, SETTINGS])}
      </nav>
      <nav className={styles.bottom} aria-label="Views">
        <PageLink icon={MAIN[0].icon} name={MAIN[0].name} href={MAIN[0].href} current={ui.view === "today" || ui.view === "week"} />
        {links([...MAIN.slice(2), ...(S?.health ? [HEALTH] : [])])}
        <PageLink name="Plan" icon="schedule" href="#/today" plan onClick={plan} />
        {links([VALLEY, SETTINGS])}
      </nav>
      {all && <div className={styles.float}><AddButton onClick={focusQuick} floating /></div>}
    </>
  );
}
