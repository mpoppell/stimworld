/* Editor (tool)
   For: Edit the valley: find any model, see it in any light, move it, and leave notes on it for Claude.
   Remember: it shows the list of models, or the Inspector once something's picked. EDIT holds what it's doing. */
import { useLayoutEffect, useRef, useState } from "react";
import { changed, useValley } from "../../world/changes";
import { narrow } from "../../world/select";
import { toast } from "../../world/toast";
import { EDIT } from "../../world/view";
import { Panel } from "../../atoms/Panel";
import { PanelButton } from "../../atoms/PanelButton";
import { Choices } from "../../molecules/Choices";
import styles from "./Editor.module.css";
import { hourText, setHour } from "./hour";
import { Inspector } from "./Inspector";
import { notesText } from "./notes";
import { closeEditor } from "./openClose";
import { Outliner } from "./Outliner";
import { setViewMode } from "./show";
import { HINTS, setTool } from "./tools";

async function copyNotes() {
  const text = notesText(); if (!text) { toast("No notes yet: pick something and add a verdict or a note"); return; }
  try { await navigator.clipboard.writeText(text); toast("Notes copied"); } catch (e) { toast("Couldn't reach the clipboard"); }
}

export function Editor() {
  useValley();
  const [search, setSearch] = useState(""), box = useRef<HTMLElement>(null);
  const chosen = JSON.stringify([EDIT.sel, EDIT.tool]), detail = EDIT.adding || (EDIT.sel && EDIT.cur.length > 0);
  useLayoutEffect(() => { if (box.current && narrow()) box.current.scrollTop = 0; }, [chosen]); // on phones the sheet scrolls as one: show what was picked
  if (!EDIT.on) return null;
  return (
    <Panel as="section" ref={box} id="editor" className={styles.editor} aria-label="Editor">
      <div className={styles.head}><h2>Edit the valley</h2><PanelButton id="edDone" size="narrow" autoFocus onClick={closeEditor}>Back to the game</PanelButton></div>
      <div className={styles.tools}><Choices id="edTools" size="wide" label="Tool" name="tool" choices={[["look", "Look"], ["move", "Move"], ["add", "Add"]]} value={EDIT.tool} onPick={setTool} /></div>
      <p id="edHint" className={styles.hint} aria-live="polite">{HINTS[EDIT.tool]}</p>
      <div id="edBar" className={styles.bar}>
        <div className={styles.show}><Choices label="Show it" name="mode" choices={[["valley", "In the valley"], ["alone", "On its own"]]} value={EDIT.mode} onPick={setViewMode} /></div>
        <button type="button" id="edSpin" className={styles.spin} aria-pressed={!!EDIT.spin} title="Spin the view slowly round what's picked" onClick={() => { EDIT.spin = !EDIT.spin; changed(); }}>Spin</button>
      </div>
      <label className={styles.time}>Time <input type="range" id="edHour" min={0} max={24} step={0.25} value={EDIT.hour} onChange={(e) => setHour(+e.target.value)} /><output id="edHourOut">{hourText(EDIT.hour)}</output></label>
      <Inspector />
      <input id="edSearch" className={styles.search} type="search" placeholder="Find a model or area" aria-label="Find a model or area" hidden={detail} value={search} onChange={(e) => setSearch(e.target.value)} />
      {!detail && <Outliner search={search} />}
      <div className={styles.foot}><PanelButton id="edCopy" kind="main" onClick={copyNotes}>Copy notes</PanelButton><small>Notes save as you type. Claude can read them too.</small></div>
    </Panel>
  );
}
