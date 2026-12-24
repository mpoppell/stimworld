/* bar (tool)
   For: the bar at the bottom while building.
   Remember: it shows the tools, the prices and a hint. */
import { $, esc } from "../../world/page";
import { city, nextGrowIn, PLAN, supplies } from "./city";
import { clearGhost, ghost, ghostFor, highlight, markAll, removeKey } from "./marks";
import { nameOf, recordOf, refundOf } from "./place";
import { PROPS } from "./props";

/* the toolbar */
const BUILD_TOOLS = { road: "Road", zone: "Zone homes", deco: "Decorate", service: "Services", remove: "Remove" };
export function drawBar() {
  const c = city(), s = supplies(), nxt = nextGrowIn();
  $("#bbSup").innerHTML = `Supplies <b>${s}</b>`;
  $("#bbTools").innerHTML = Object.entries(BUILD_TOOLS).map(([k, n]) => `<button type="button" data-tool="${k}" aria-pressed="${PLAN.tool === k}">${n}</button>`).join("");
  $("#bbTools").querySelectorAll("[data-tool]").forEach((b: any) => (b.onclick = () => chooseTool(PLAN.tool === b.dataset.tool! ? null : b.dataset.tool!)));
  const tab = PLAN.tool === "deco" || PLAN.tool === "service" ? PLAN.tool : null;
  $("#bbPal").innerHTML = tab ? Object.entries(PROPS).filter(([, v]) => v[2] === tab).map(([k, v]) => `<button type="button" data-kind="${k}" aria-pressed="${PLAN.kind === k}"${v[1] > s ? " disabled" : ""}>${esc(v[0])}<small>${v[1]}</small></button>`).join("") : "";
  if (PLAN.tool === "road") { $("#bbPal").innerHTML = [["straight", "Straight"], ["curve", "Curved"], ["free", "Freeform"]].map(([m, n]) => `<button type="button" data-mode="${m}" aria-pressed="${PLAN.mode === m}">${n}</button>`).join("");
    $("#bbPal").querySelectorAll("[data-mode]").forEach((b: any) => (b.onclick = () => { PLAN.mode = b.dataset.mode!; PLAN.bend = null; drawBar(); })); }
  if (!PLAN.tool && PLAN.sel && recordOf(PLAN.sel)[1]) { $("#bbPal").innerHTML = `<span class="bbSel">${esc(nameOf(PLAN.sel))}</span><button type="button" id="bbRemove" class="danger">Remove it<small>${refundOf(PLAN.sel)} supplies back</small></button><button type="button" id="bbDeselect">Close</button>`;
    $("#bbRemove").onclick = () => removeKey(PLAN.sel); $("#bbDeselect").onclick = () => { PLAN.sel = null; highlight(null); drawBar(); }; }
  if (tab && PLAN.kind) $("#bbPal").insertAdjacentHTML("beforeend", `<button type="button" id="bbTurn" aria-label="Turn it">Turn</button>`);
  $("#bbPal").querySelectorAll("[data-kind]").forEach((b: any) => (b.onclick = () => { PLAN.kind = b.dataset.kind; ghostFor(); drawBar(); }));
  if ($("#bbTurn")) $("#bbTurn").onclick = () => { PLAN.a += Math.PI / 8; if (ghost) ghost.rotation.y = PLAN.a; };
  const hint = ({ road: !PLAN.start ? "Click where the road starts. It joins up with roads you've built."
      : PLAN.mode === "curve" ? (PLAN.bend ? "Now click where it ends. Right-click or Esc to stop." : "Click where it should bend towards.")
      : PLAN.mode === "free" ? "Click to end this stretch: it bends to carry on smoothly. Keep clicking; right-click or Esc to stop."
      : "Click to end this stretch. Keep clicking to carry on; right-click or Esc to stop.",
    zone: "Click one of your roads to zone plots down both sides. Homes grow on them as you finish work.",
    deco: PLAN.kind ? "Click to place it. Turn (or R) rotates it." : "Pick something to place.", service: PLAN.kind ? "Click to place it. Turn (or R) rotates it." : "Pick a service to place.",
    remove: "Everything marked in red can go: click it to remove it and get its supplies back. Click a ruin to clear the space." } as Record<string, string>)[PLAN.tool] || (PLAN.sel ? "Remove it for a full refund, or pick a tool." : "Pick a tool, or click something you've built to remove it. Removing gives a full refund.");
  $("#bbHint").textContent = PLAN.msg || hint;
  $("#bbGrow").textContent = c.zones.length ? (nxt === null ? "Every zoned plot has a home. Zone more to keep growing." : `Next home grows after ${nxt} more supplies of work.`) : "";
}
export function chooseTool(t: string | null) { PLAN.sel = null; highlight(null); PLAN.tool = t; PLAN.kind = null; PLAN.start = null; PLAN.bend = null; PLAN.tan = null; PLAN.msg = ""; clearGhost(); if (t === "deco") PLAN.kind = "oak"; if (t === "service") PLAN.kind = "market"; ghostFor(); markAll(); drawBar(); }
