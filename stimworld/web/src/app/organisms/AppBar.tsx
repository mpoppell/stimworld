/* AppBar (organism)
   For: the bar along the top: the page's name, Home or Work, the timer, undo, and light or dark.
   Remember: on a phone it slips away as you scroll down and comes back as you scroll up. */
import { useEffect, useState } from "react";
import { IconButton } from "../atoms/IconButton";
import { openDialog } from "../state/dialogs";
import { TITLES } from "../state/names";
import { currentTab, TAB_PAGES } from "../state/tabs";
import { isPhone } from "../state/screen";
import { useStore } from "../state/store";
import { setTheme, useIsDark } from "../state/theme";
import { useEvery } from "../state/ticks";
import { undo, undoable } from "../state/undo";
import styles from "./AppBar.module.css";
import { full } from "../state/access";
import { ContextChip, ContextSwitch } from "./ContextSwitch";
import { TimerControls } from "./TimerControls";

function useScrolling() {
  const { ui } = useStore();
  const [scrolled, setScrolled] = useState(false), [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const scroll = () => {
      const y = window.scrollY;
      setScrolled(y > 4);
      if (isPhone() && !ui.dragging) {
        if (y > last + 6 && y > 120) setAway(true);
        else if (y < last - 6 || y < 60) setAway(false);
      }
      last = y;
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, [ui]);
  return { scrolled, away };
}

function Undo() {
  useEvery(5000);
  const last = undoable();
  return last && <IconButton icon="undo" label={`Undo: ${last.label} (Ctrl+Z)`} onClick={undo} />;
}

export function AppBar() {
  const { S, ui } = useStore();
  const { scrolled, away } = useScrolling();
  const dark = useIsDark();
  const context = full() && ui.view !== "health";  // Home, Work or Both means nothing for your health
  const look = [styles.bar, scrolled && styles.scrolled, away && styles.away, S.timer.status !== "idle" && styles.timing].filter(Boolean).join(" ");
  return (
    <header className={look}>
      <div className={styles.brand}>
        <svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-28 16 16)" /><circle cx="16" cy="16" r="5" /></svg>
        <h1>{TAB_PAGES.includes(ui.view) ? currentTab().name : TITLES[ui.view]}</h1>
      </div>
      {context && <div className={styles.switch}><ContextSwitch /></div>}
      <div className={styles.end}>
        {context && <ContextChip small={S.timer.status !== "idle"} />}
        <span className={styles.onPhone}><IconButton icon="search" label="Find a task or do something" onClick={() => openDialog("palette", {})} /></span>
        <TimerControls />
        <Undo />
        <span className={styles.notOnPhone}>
          <IconButton icon={dark ? "light_mode" : "dark_mode"} label={dark ? "Use light theme" : "Use dark theme"} onClick={() => setTheme(dark ? "light" : "dark")} />
        </span>
      </div>
    </header>
  );
}
