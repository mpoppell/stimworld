/* ValleySettings (panel)
   For: the settings menu: the look, the time of day, the way into Edit, and where the data comes from.
   Remember: the look is kept in this browser. The time goes back to now when you open the valley again. */
import { useEffect, useRef, useState } from "react";
import { changed, useValley } from "../world/changes";
import { setTimeOfDay, timeOfDay } from "../world/chosen";
import { keepLive, LINK, liveApi, SERVED, setLink } from "../world/live";
import { toast } from "../world/toast";
import { EDIT } from "../world/view";
import { LOOK } from "../atoms/looks";
import { Panel } from "../atoms/Panel";
import { PanelButton } from "../atoms/PanelButton";
import { PanelSelect } from "../atoms/PanelSelect";
import { PanelTab } from "../atoms/PanelTab";
import { lightChosenTime } from "../land/light";
import styles from "./ValleySettings.module.css";

const LOOKS = [{ value: "diorama", text: "Toy diorama" }, { value: "storybook", text: "Storybook ink" }, { value: "pixel", text: "Hi-bit pixel" }, { value: "watercolour", text: "Watercolour" }];
const TIMES = [{ value: "now", text: "Now" }, { value: "6.3", text: "Dawn" }, { value: "13", text: "Day" }, { value: "20.4", text: "Dusk" }, { value: "22.5", text: "Night" }];
const LINK_TEXT: Record<string, string> = {
  served: "Live from Stimworld", live: "Live from Stimworld, through your Home Assistant connector", sample: "Sample day: nothing here is saved",
  waiting: "Connecting to Stimworld…", offline: "Stimworld didn't answer, so this is the last day it sent",
};

async function connect() {
  setLink("waiting");
  try { const d = await liveApi("api/game"); keepLive(d); try { sessionStorage.setItem("landfall-reloaded", "1"); } catch (e) {} location.reload(); }
  catch (e: any) { setLink(e.code === "offline" ? "sample" : "offline", e.code); toast(e.code === "offline" ? "The Home Assistant connector isn't available here" : "Stimworld didn't answer: check Home Assistant is up"); }
}

export function ValleySettings({ onLook, onEdit }: { onLook: (look: string) => void; onEdit: () => void }) {
  useValley();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current!.querySelector("select")!.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current!.focus(); } };
    const press = (e: PointerEvent) => { if (!box.current!.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", press);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", press); };
  }, [open]);
  const editing = EDIT.on, was = useRef(false);
  useEffect(() => { if (was.current && !editing) button.current?.focus(); was.current = editing; }, [editing]); // back where you opened Edit from
  if (EDIT.cityOn) return null;

  const at = LINK.at && (LINK.state === "live" || LINK.state === "served") ? `, updated ${LINK.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase().replace(" ", "")}` : "";
  return (
    <div ref={box} className={styles.place}>
      <PanelTab ref={button} id="setBtn" aria-expanded={open} aria-controls="settings" onClick={() => setOpen(!open)}><span aria-hidden="true">⚙</span> Settings</PanelTab>
      <Panel id="settings" className={styles.menu} hidden={!open}>
        <h2>Settings</h2>
        <label className={styles.row}><span>Look</span><PanelSelect id="look" choices={LOOKS} value={LOOK} onPick={onLook} /></label>
        {!editing && <label className={styles.row}><span>Time of day</span><PanelSelect id="timeSel" choices={TIMES} value={timeOfDay} onPick={(v) => { setTimeOfDay(v); lightChosenTime(); changed(); }} /></label>}
        {!editing && <PanelButton id="editBtn" onClick={() => { setOpen(false); onEdit(); }}>Edit the valley</PanelButton>}
        <p id="dataLine" className={styles.data}><b>Data:</b> {LINK_TEXT[LINK.state] || ""}{at}.</p>
        {!SERVED && (LINK.state === "sample" || LINK.state === "offline") && <PanelButton id="connectBtn" onClick={connect}>Connect to Stimworld</PanelButton>}
      </Panel>
    </div>
  );
}
