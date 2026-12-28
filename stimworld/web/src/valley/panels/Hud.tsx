/* Hud (panel)
   For: the top of the screen: the date, a few readings, the water meter, and the buttons for Build, Edit, Replay and the settings.
   Remember: `children` is the settings. Each reading is one string, because words in pieces are spaced slightly differently. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useValley } from "../world/changes";
import { shift } from "../world/chosen";
import { DATA, SUPPLY } from "../world/day";
import { LIVE, SERVED } from "../world/live";
import { REPLAY } from "../world/replay";
import { d } from "../world/page";
import { EDIT } from "../world/view";
import { HudChip } from "../atoms/HudChip";
import { Panel } from "../atoms/Panel";
import { PanelTab } from "../atoms/PanelTab";
import { GlassMeter } from "../molecules/GlassMeter";
import styles from "./Hud.module.css";
import { addWater } from "./wellbeing";

/** What's left of the 25 minutes, counting down. */
function ShiftChip({ end }: { end: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const each = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(each);
  }, []);
  const left = Math.max(0, end - performance.now());
  return <HudChip id="shift" about="shift">{`Shift ${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`}</HudChip>;
}

export function Hud({ onBuild, onEdit, onReplay, children }: { onBuild: () => void; /** Opens Edit, the view for reviewing and arranging the valley's models. */ onEdit: () => void; /** Replays the week, when given. */ onReplay?: () => void; children: ReactNode }) {
  useValley();
  const build = useRef<HTMLButtonElement>(null), building = EDIT.cityOn, was = useRef(false);
  useEffect(() => { if (was.current && !building) build.current?.focus(); was.current = building; }, [building]); // back where you opened Build from
  const edit = useRef<HTMLButtonElement>(null), editing = EDIT.on, wasEditing = useRef(false);
  useEffect(() => { if (wasEditing.current && !editing) edit.current?.focus(); wasEditing.current = editing; }, [editing]); // and where you opened Edit from
  const next = DATA.doses.find((x) => !x.taken), today = LIVE?.today_points?.total;
  return (
    <div id="hud" className={styles.hud}>
      <Panel id="day" className={styles.day} hidden={EDIT.on || REPLAY.on}>
        <h1 id="dayTitle">{d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h1>
        <p id="dayLine">{`Day ${DATA.day} in the valley`}</p>
        <div className={styles.chips} id="chips">
          {SERVED && <HudChip href="./" title="Back to your tasks in Stimworld">Stimworld</HudChip>}
          {SUPPLY.n !== null && <HudChip about="supplies">{`Supplies ${SUPPLY.n}${today ? ` (+${today} today)` : ""}`}</HudChip>}
          {next && <HudChip about="dose">{`${next.name} ${next.due ? "due now" : `due ${next.at}`}`}</HudChip>}
          {shift && <ShiftChip end={shift.end} />}
        </div>
        {DATA.water && <div className={styles.water}><GlassMeter water={DATA.water} onAdd={addWater} /></div>}
      </Panel>
      {!EDIT.on && !building && !REPLAY.on && <PanelTab ref={build} id="buildBtn" onClick={onBuild}>Build</PanelTab>}
      {!EDIT.on && !building && !REPLAY.on && <PanelTab ref={edit} id="editBtn" onClick={onEdit} title="Review and arrange the valley's models">Edit</PanelTab>}
      {!EDIT.on && !building && !REPLAY.on && onReplay && <PanelTab id="replayBtn" onClick={onReplay} title="Play your week back in the valley">Replay</PanelTab>}
      {children}
    </div>
  );
}
