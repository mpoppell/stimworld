/* SidePanel (panel)
   For: today's list or the colony, or the card of whatever you've picked. On a phone it's a sheet that a button opens.
   Remember: what shows depends only on `selected`, `sideTab` and `ctx` in world/chosen. */
import { useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { changed, useValley } from "../world/changes";
import { selected, setSheet, sheet } from "../world/chosen";
import { REPLAY } from "../world/replay";
import { places, taskOf } from "../world/places";
import { narrow, select } from "../world/select";
import { EDIT } from "../world/view";
import { BackLink } from "../atoms/BackLink";
import { Panel } from "../atoms/Panel";
import { PanelButton } from "../atoms/PanelButton";
import { PanelTab } from "../atoms/PanelTab";
import { PlaceCard } from "./PlaceCard";
import { RuinCard } from "./RuinCard";
import styles from "./SidePanel.module.css";
import { TaskCard } from "./TaskCard";
import { Today } from "./Today";

/** The card for a task, a ruin, or any other place. */
function Card({ placeKey }: { placeKey: string }) {
  const task = placeKey.startsWith("task:") && taskOf(+placeKey.slice(5));
  if (task) return <TaskCard task={task} />;
  const place = places[placeKey];
  return place.ruin || (place.struct && place.struct.state !== "standing") ? <RuinCard place={place} /> : <PlaceCard place={place} />;
}

export function SidePanel() {
  useValley();
  const list = useRef<HTMLElement>(null), back = useRef<HTMLButtonElement>(null), shut = useRef<HTMLButtonElement>(null), opener = useRef<HTMLButtonElement>(null);
  const key = selected && (places[selected] || (selected.startsWith("task:") && taskOf(+selected.slice(5)))) ? selected : null; // a task can go while its card is open
  useLayoutEffect(() => {
    if (key) { list.current!.scrollTop = 0; back.current!.focus({ preventScroll: true }); }
  }, [key]);
  const away = EDIT.on || EDIT.cityOn;

  const close = () => {
    flushSync(() => select(null));
    list.current!.querySelector<HTMLElement>(`button[data-key="${key}"]`)?.focus();
  };
  const openSheet = () => { flushSync(() => { setSheet(true); changed(); }); shut.current!.focus(); };
  const closeSheet = () => { flushSync(() => { setSheet(false); select(null); }); opener.current?.focus(); };
  useEffect(() => {
    if (!sheet || away) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && narrow()) closeSheet(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [sheet, away]);
  if (REPLAY.on) return null; // a replay is of another time: today's list waits
  return (
    <>
      <aside id="side" className={styles.side} hidden={away}>
        <Panel as="nav" ref={list} id="list" className={`${styles.list} ${key ? styles.card : ""} ${sheet ? styles.open : ""}`} aria-label="Today's tasks">
          {sheet && <div className={styles.shut}><PanelButton ref={shut} size="compact" onClick={closeSheet}>Close</PanelButton></div>}
          {key ? <><BackLink ref={back} id="close" className={styles.back} onClick={close}>Today in the colony</BackLink><Card placeKey={key} /></> : <Today />}
        </Panel>
      </aside>
      {!away && !sheet && !key && <PanelTab ref={opener} id="phoneList" size="low" className={styles.phone} aria-expanded={false} onClick={openSheet}>Today's tasks</PanelTab>}
    </>
  );
}
