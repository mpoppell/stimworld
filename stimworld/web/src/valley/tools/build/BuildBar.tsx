/* BuildBar (tool)
   For: the bar at the bottom while you build: the tools, what each has to offer and its price, and a hint.
   Remember: PLAN holds what's being built. What a click on the map does is in click. */
import { changed, useValley } from "../../world/changes";
import { isLive } from "../../world/live";
import { Panel } from "../../atoms/Panel";
import { PanelButton } from "../../atoms/PanelButton";
import { addSampleDay, chooseTool, exitBuild, turnGhost } from "./build";
import styles from "./BuildBar.module.css";
import { city, nextGrowIn, PLAN, supplies } from "./city";
import { ghostFor, highlight, removeKey } from "./marks";
import { nameOf, recordOf, refundOf } from "./place";
import { PROPS } from "./propKinds";

const TOOLS = { road: "Road", zone: "Zone homes", deco: "Decorate", service: "Services", remove: "Remove" };
const MODES = { straight: "Straight", curve: "Curved", free: "Freeform" };

function hint(): string {
  if (PLAN.msg) return PLAN.msg;
  switch (PLAN.tool) {
    case "road":
      if (!PLAN.start) return "Click where the road starts. It joins up with roads you've built.";
      if (PLAN.mode === "curve") return PLAN.bend ? "Now click where it ends. Right-click or Esc to stop." : "Click where it should bend towards.";
      return PLAN.mode === "free" ? "Click to end this stretch: it bends to carry on smoothly. Keep clicking; right-click or Esc to stop."
        : "Click to end this stretch. Keep clicking to carry on; right-click or Esc to stop.";
    case "zone": return "Click one of your roads to zone plots down both sides. Homes grow on them as you finish work.";
    case "deco": case "service": return PLAN.kind ? "Click to place it. Turn (or R) rotates it." : `Pick ${PLAN.tool === "deco" ? "something" : "a service"} to place.`;
    case "remove": return "Everything marked in red can go: click it to remove it and get its supplies back. Click a ruin to clear the space.";
    default: return PLAN.sel ? "Remove it for a full refund, or pick a tool." : "Pick a tool, or click something you've built to remove it. Removing gives a full refund.";
  }
}

export function BuildBar() {
  useValley();
  if (!PLAN.on) return null;
  const left = supplies(), next = nextGrowIn(), tab = PLAN.tool === "deco" || PLAN.tool === "service" ? PLAN.tool : null, picked = !PLAN.tool && PLAN.sel && recordOf(PLAN.sel)[1];
  return (
    <Panel as="section" id="buildBar" className={styles.bar} role="toolbar" aria-label="Build">
      <div className={styles.top}>
        <span id="bbSup" className={styles.supplies}>Supplies <b>{left}</b></span>
        <div id="bbTools" className={styles.tools}>
          {Object.entries(TOOLS).map(([tool, name]) => <button key={tool} type="button" className={tool === "remove" ? styles.remove : ""} data-tool={tool} aria-pressed={PLAN.tool === tool} onClick={() => chooseTool(PLAN.tool === tool ? null : tool)}>{name}</button>)}
        </div>
        <PanelButton id="bbDone" autoFocus onClick={exitBuild}>Done</PanelButton>
      </div>
      {(tab || picked || PLAN.tool === "road") && (
        <div id="bbPal" className={styles.offers}>
          {PLAN.tool === "road" && Object.entries(MODES).map(([mode, name]) => <button key={mode} type="button" data-mode={mode} aria-pressed={PLAN.mode === mode} onClick={() => { PLAN.mode = mode; PLAN.bend = null; changed(); }}>{name}</button>)}
          {tab && Object.entries(PROPS).filter(([, p]) => p[2] === tab).map(([kind, p]) => (
            <button key={kind} type="button" data-kind={kind} aria-pressed={PLAN.kind === kind} disabled={p[1] > left} onClick={() => { PLAN.kind = kind; ghostFor(); changed(); }}>{p[0]}<small>{p[1]}</small></button>
          ))}
          {tab && PLAN.kind && <button type="button" id="bbTurn" aria-label="Turn it" onClick={() => turnGhost()}>Turn</button>}
          {picked && (
            <>
              <span className={styles.picked} data-part="picked">{nameOf(PLAN.sel)}</span>
              <button type="button" id="bbRemove" className={styles.danger} onClick={() => removeKey(PLAN.sel)}>Remove it<small>{refundOf(PLAN.sel)} supplies back</small></button>
              <button type="button" id="bbDeselect" onClick={() => { PLAN.sel = null; highlight(null); changed(); }}>Close</button>
            </>
          )}
        </div>
      )}
      <p id="bbHint" className={styles.hint} aria-live="polite">{hint()}</p>
      <div className={styles.foot}>
        <span id="bbGrow">{city().zones.length ? (next === null ? "Every zoned plot has a home. Zone more to keep growing." : `Next home grows after ${next} more supplies of work.`) : ""}</span>
        {!isLive() && <button type="button" id="bbSample" onClick={addSampleDay}>Add a day's work (sample)</button>}
      </div>
    </Panel>
  );
}
