/* settings (panel)
   For: the settings menu: the time of day, the look, and where the data comes from.
   Remember: what you choose is kept in this browser. */
import { keepLive, LINK, LIVE, liveApi, SERVED } from "../world/live";
import { $, esc } from "../world/page";
import { toast } from "./toast";

/* the settings menu: Look, time of day, the editor, and where the data comes from */
function drawSettings() {
  const line = $("#dataLine"); if (!line) return;
  const at = LINK.at ? `, updated ${LINK.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).toLowerCase().replace(" ", "")}` : "";
  line.innerHTML = `<b>Data:</b> ${esc(LINK_TEXT[LINK.state] || "")}${LINK.state === "live" || LINK.state === "served" ? at : ""}.`;
  $("#connectBtn").hidden = SERVED || !(LINK.state === "sample" || LINK.state === "offline");
}
function toggleSettings(open?: boolean) {
  const p = $("#settings"), b = $("#setBtn"), on = open ?? p.hidden;
  p.hidden = !on; b.setAttribute("aria-expanded", String(on)); if (on) { drawSettings(); p.querySelector("select").focus(); }
}
export function startSettings() {
  $("#setBtn").onclick = () => toggleSettings();
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#settings").hidden) { toggleSettings(false); $("#setBtn").focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!$("#settings").hidden && !$("#setWrap").contains(e.target)) toggleSettings(false); });
  $("#editBtn").addEventListener("click", () => toggleSettings(false));
  $("#connectBtn").onclick = async () => {
    setLink("waiting");
    try { const d = await liveApi("api/game"); keepLive(d); try { sessionStorage.setItem("landfall-reloaded", "1"); } catch (e) {} location.reload(); }
    catch (e: any) { setLink(e.code === "offline" ? "sample" : "offline", e.code); toast(e.code === "offline" ? "The Home Assistant connector isn't available here" : "Stimworld didn't answer: check Home Assistant is up"); }
  };
}
const LINK_TEXT: Record<string, string> = { served: "Live from Stimworld", live: "Live from Stimworld, through your Home Assistant connector", sample: "Sample day: nothing here is saved",
  waiting: "Connecting to Stimworld…", offline: "Stimworld didn't answer, so this is the last day it sent" };
export function setLink(state: string, err?: string) {
  LINK.state = state; LINK.err = err || null; if (state === "live" || state === "served") LINK.at = new Date();
  document.body.classList.toggle("live", !!LIVE && state !== "sample");
  drawSettings();
}
