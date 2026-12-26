/* Navigation (organism)
   For: moving between pages: a side bar, or on a phone a bar along the bottom and a floating +.
   Remember: the phone's bar has Plan instead of Wall, because a phone doesn't hang on a wall. An Assigned account gets only its pages, and no +. Health shows once its data is there (Everything accounts only). Views opens the tab row (Calendar, Board, Table, Blueprint and the views you make), at the tab last open. */
import type { MouseEvent } from "react";
import { openPlanner } from "../state/dialogs";
import { AddButton } from "../atoms/AddButton";
import { full, level, pageFor } from "../state/access";
import { PageLink } from "../molecules/PageLink";
import { focusQuick } from "../state/quick";
import { useStore } from "../state/store";
import styles from "./Navigation.module.css";

const page = (view: string, name: string, icon: string) => ({ view, name, icon, href: `#/${view}` });
const TAB_PAGES = ["today", "week", "streams", "list", "blueprint"];
const WALL = page("display", "Wall", "fullscreen"), SETTINGS = page("settings", "Settings", "settings"), HEALTH = page("health", "Health", "favorite");
const VALLEY = { view: "", name: "Valley", icon: "landscape", href: "landfall" };
type Link = typeof WALL;

export function Navigation() {
  const { S, ui } = useStore();
  if (level() === "nothing") return null;
  const all = full(), allowed = (pages: Link[]) => pages.filter((p) => all || !p.view || pageFor(p.view) === p.view);
  const links = (pages: Link[]) => allowed(pages).map(({ view, ...link }) => <PageLink key={link.name} {...link} current={ui.view === view} />);
  const views = <PageLink icon="tab" name="Views" href={`#/v/${ui.tab ?? "calendar"}`} current={TAB_PAGES.includes(ui.view)} />;
  const plan = (e: MouseEvent) => {
    e.preventDefault();
    if (ui.view !== "today") location.hash = "#/today";
    openPlanner();
  };
  return (
    <>
      <nav className={styles.side} aria-label="Views">
        {all && <div className={styles.add}><AddButton onClick={focusQuick} /></div>}
        {views}
        {links([...(S?.health ? [HEALTH] : []), WALL, VALLEY, SETTINGS])}
      </nav>
      <nav className={styles.bottom} aria-label="Views">
        {views}
        {links(S?.health ? [HEALTH] : [])}
        <PageLink name="Plan" icon="schedule" href="#/today" plan onClick={plan} />
        {links([VALLEY, SETTINGS])}
      </nav>
      {all && <div className={styles.float}><AddButton onClick={focusQuick} floating /></div>}
    </>
  );
}
